import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { toastApiError } from "@/lib/api-error";
import { ArrowLeft, RotateCcw, Trash, Trash2, UsersRound } from "lucide-react";
import { Avatar, Button, Spinner, StatusPill } from "@/components/ui";
import { FilterToolbar } from "@/components/ui/filter-tool-bar";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { TEAM_ROLE_SUBNAV } from "@/features/backoffice/team-role/navigation";
import { EmptyState } from "@/components/common/EmptyState";
import { EmptyValue } from "@/features/backoffice/components/EmptyValue";
import {
  DataTable,
  type Column,
} from "@/features/backoffice/components/DataTable";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import { useModal } from "@/lib/context/ModalContext";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { type Member } from "@/features/backoffice/team-role/api";
import {
  useBulkHardDeleteMembers,
  useBulkRestoreMembers,
  useHardDeleteMember,
  useMembers,
  useRestoreMember,
} from "@/features/backoffice/team-role/hooks";
import { RequirePermission } from "@/features/auth/components/RequirePermission";

function extractErrorMessage(error: unknown): string | undefined {
  const message = (
    error as { response?: { data?: { message?: string | string[] } } }
  )?.response?.data?.message;
  return Array.isArray(message) ? message.join(" ") : message;
}

/** "Corbeille" — soft-deleted (retirés) members only, same split-out-page
 * pattern as ProductsTrashPage/CustomersTrashPage: its own bulk bar and
 * row actions (Restaurer/Supprimer définitivement) never share state or
 * JSX branches with the main Membres list's very different action set.
 * Uses the members-scoped bulk endpoints (assertBulkTarget's 'member'
 * scope on the backend) — hard-delete stays blocked for any member still
 * tied to real records (orders processed, stock movements, activity…),
 * same guard hardDeleteUser already enforces for customers. */
function MembersTrashPageContent() {
  const navigate = useNavigate();
  const ability = useAppAbility();
  const canManage = ability.can("update", "users");
  const { openConfirmModal } = useModal();
  const { data, isLoading, isError } = useMembers({
    limit: 100,
    includeDeleted: true,
  });
  const restoreMember = useRestoreMember();
  const hardDeleteMember = useHardDeleteMember();
  const bulkRestore = useBulkRestoreMembers();
  const bulkHardDelete = useBulkHardDeleteMembers();

  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  // Bumped after a bulk action to force DataTable to remount and drop its
  // own internal checkbox state — it has no external "clear selection" API.
  const [tableKey, setTableKey] = useState(0);

  const deletedMembers = (data?.data ?? []).filter((m) => m.deleted_at);

  const filtered = deletedMembers.filter((m) => {
    if (!search) return true;
    const query = search.toLowerCase();
    return (
      m.full_name.toLowerCase().includes(query) ||
      m.email.toLowerCase().includes(query)
    );
  });

  function clearSelection() {
    setSelectedIds(new Set());
    setTableKey((key) => key + 1);
  }

  function reportBulkResult(
    result: { succeeded: number[]; failed: { id: number; reason: string }[] },
    verbPastParticiple: string,
  ) {
    const { succeeded, failed } = result;
    if (failed.length === 0) {
      toast.success(`${succeeded.length} membre(s) ${verbPastParticiple}`);
      return;
    }
    // Surface the backend's own reason (already specific — orders,
    // stock movement history, activity…) instead of a bare count, same
    // as the single-row action's own error modal.
    const reasons = failed.map((f) => f.reason).join(" · ");
    if (succeeded.length === 0) {
      toast.error(
        failed.length === 1
          ? failed[0].reason
          : `Aucun membre n'a pu être ${verbPastParticiple} (${failed.length} échec(s)).`,
        failed.length > 1 ? { description: reasons } : undefined,
      );
    } else {
      toast.error(
        `${succeeded.length} membre(s) ${verbPastParticiple}, ${failed.length} en échec.`,
        { description: reasons },
      );
    }
  }

  const handleRestore = async (member: Member) => {
    try {
      await restoreMember.mutateAsync(member.id);
      toast.success("Membre restauré");
    } catch (error) {
      toastApiError(error, "Impossible de restaurer ce membre.");
    }
  };

  const handleHardDelete = (member: Member) => {
    openConfirmModal({
      icon: <Trash2 className="size-5" />,
      iconVariant: "danger",
      title: "Supprimer définitivement ?",
      description: `« ${member.full_name} » sera supprimé de façon irréversible. Cette action ne peut pas être annulée.`,
      confirmLabel: "Supprimer définitivement",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await hardDeleteMember.mutateAsync(member.id);
          toast.success("Membre supprimé définitivement");
        } catch (error) {
          // Same reasoning as CustomersTrashPage's identical fallback: the
          // backend already returns a specific, friendly reason (orders
          // processed, stock movement history…) instead of a raw FK
          // error — the member just stays soft-deleted here.
          openConfirmModal({
            icon: <UsersRound className="size-5" />,
            iconVariant: "warning",
            title: "Suppression définitive impossible",
            description:
              extractErrorMessage(error) ??
              "Ce membre est encore lié à d'autres données (commandes, mouvements de stock…) et ne peut pas être supprimé définitivement. Il reste archivé.",
            cancelLabel: "Fermer",
            confirmLabel: "Compris",
            onConfirm: () => {},
          });
        }
      },
    });
  };

  function handleBulkRestore() {
    const count = selectedIds.size;
    openConfirmModal({
      icon: <UsersRound className="size-5" />,
      title: `Restaurer ${count} membre(s) ?`,
      description: "Les membres sélectionnés seront restaurés et retrouveront l'accès au backoffice.",
      confirmLabel: "Restaurer",
      onConfirm: async () => {
        const result = await bulkRestore.mutateAsync(Array.from(selectedIds).map(Number));
        reportBulkResult(result, "restauré(s)");
        clearSelection();
      },
    });
  }

  function handleBulkHardDelete() {
    const count = selectedIds.size;
    openConfirmModal({
      icon: <Trash2 className="size-5" />,
      iconVariant: "danger",
      title: `Supprimer définitivement ${count} membre(s) ?`,
      description:
        "Cette action est irréversible. Les membres encore liés à des commandes ou des mouvements de stock ne pourront pas être supprimés définitivement et resteront archivés.",
      confirmLabel: "Supprimer définitivement",
      confirmVariant: "danger",
      onConfirm: async () => {
        const result = await bulkHardDelete.mutateAsync(Array.from(selectedIds).map(Number));
        reportBulkResult(result, "supprimé(s) définitivement");
        clearSelection();
      },
    });
  }

  const columns: Column<Member>[] = [
    {
      key: "member",
      header: "Membre",
      width: "28%",
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={row.full_name} size="sm" className="size-8 text-caption" />
          <span className="truncate text-body-sm text-foreground">{row.full_name}</span>
        </div>
      ),
    },
    {
      key: "email",
      header: "E-mail",
      width: "26%",
      render: (row) => (
        <span className="truncate text-body-sm text-foreground-secondary">{row.email}</span>
      ),
    },
    {
      key: "role",
      header: "Rôle",
      width: "18%",
      render: (row) => {
        const label = row.roles?.[0]?.label ?? row.roles?.[0]?.name ?? "Rôle inconnu";
        return row.roles?.length ? (
          <StatusPill tone="info">{label}</StatusPill>
        ) : (
          <span className="text-body-sm text-foreground-muted">Aucun rôle</span>
        );
      },
    },
    {
      key: "deleted_at",
      header: "Retiré le",
      width: "18%",
      render: (row) =>
        row.deleted_at ? (
          <span className="text-caption text-foreground-muted">
            {new Date(row.deleted_at).toLocaleDateString("fr-FR")}
          </span>
        ) : (
          <EmptyValue>Date inconnue</EmptyValue>
        ),
    },
  ];

  return (
    <>
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Équipe & rôles", to: "/backoffice/team/members" },
          { label: "Corbeille" },
        ]}
        title="Corbeille"
        subtitle="Membres retirés, restaurez-les ou supprimez-les définitivement."
        actions={
          <Button variant="secondary" onClick={() => navigate("/backoffice/team/members")}>
            <ArrowLeft className="size-4" />
            Retour aux membres
          </Button>
        }
      />

      <SubNav items={TEAM_ROLE_SUBNAV} />

      <div className="flex flex-col gap-4 px-4 md:px-8 py-5 md:py-8">
        <FilterToolbar
          searchPlaceholder="Nom ou e-mail…"
          onSearchChange={setSearch}
          hideFilters
        />

        {canManage && selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="flex size-6 items-center justify-center rounded-full bg-accent text-caption font-semibold text-white">
                {selectedIds.size}
              </span>
              <span className="text-body-sm font-semibold text-white">
                membre{selectedIds.size !== 1 ? "s" : ""} sélectionné
                {selectedIds.size !== 1 ? "s" : ""}
              </span>
              <button
                type="button"
                onClick={clearSelection}
                className="text-caption text-white/70 hover:text-white"
              >
                Tout désélectionner
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="secondary" onClick={handleBulkRestore}>
                Restaurer
              </Button>
              <Button type="button" size="sm" variant="danger" onClick={handleBulkHardDelete}>
                Supprimer définitivement
              </Button>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : isError ? (
          <p className="py-16 text-center text-body-sm text-error">
            Impossible de charger la corbeille.
          </p>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Trash className="h-8 w-8 text-primary" />}
            title="La corbeille est vide"
            description="Les membres retirés apparaîtront ici, restaurables à tout moment."
          />
        ) : (
          <DataTable
            key={tableKey}
            columns={columns}
            data={filtered}
            getRowId={(row) => String(row.id)}
            selectable={canManage}
            onSelectionChange={canManage ? setSelectedIds : undefined}
            actions={
              canManage
                ? (row) => (
                    <DropdownActionMenu
                      actions={[
                        {
                          label: "Restaurer",
                          icon: <RotateCcw className="size-4" />,
                          onClick: () => handleRestore(row),
                        },
                        { type: "divider" },
                        {
                          label: "Supprimer définitivement",
                          icon: <Trash2 className="size-4" />,
                          destructive: true,
                          onClick: () => handleHardDelete(row),
                        },
                      ]}
                    />
                  )
                : undefined
            }
          />
        )}
      </div>
    </>
  );
}

/** Gated on users:read — the same resource this page already checks
 * for its own actions. The sidebar hides the section without it, but the
 * route stayed reachable by URL. */
export default function MembersTrashPage() {
  return (
    <RequirePermission action="read" resource="users">
      <MembersTrashPageContent />
    </RequirePermission>
  );
}
