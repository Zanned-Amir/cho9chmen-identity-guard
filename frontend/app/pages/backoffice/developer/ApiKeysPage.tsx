import { useState } from "react";
import { useNavigate } from "react-router";
import { KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { DataTable, type Column } from "@/features/backoffice/components/DataTable";
import { EmptyState } from "@/components/common/EmptyState";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import { Badge, Button, Pagination, Spinner, StatusPill } from "@/components/ui";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { useDeveloperTabs } from "@/features/backoffice/developer/constants";
import { useApiKeys, useDeleteApiKey } from "@/features/backoffice/api-keys/hooks";
import { useModal } from "@/lib/context/ModalContext";
import { toastApiError } from "@/lib/api-error";
import { toast } from "sonner";
import type { ApiKey } from "@/features/backoffice/api-keys/api";
import { StatusActiveIcon, StatusKeyRevokedIcon, StatusPausedIcon } from "@/assets/svg";

const STATUS_TONE = {
  active: "success",
  disabled: "warning",
  revoked: "error",
} as const;

const STATUS_ICON = {
  active: StatusActiveIcon,
  disabled: StatusPausedIcon,
  revoked: StatusKeyRevokedIcon,
};

const STATUS_LABEL = {
  active: "Active",
  disabled: "Désactivée",
  revoked: "Révoquée",
} as const;

/** "Never" reads badly in a table of dates; say what it means instead. */
function formatUsed(value: string | null): string {
  if (!value) return "Jamais utilisée";
  return new Date(value).toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function formatExpiry(value: string | null): string {
  if (!value) return "N'expire pas";
  const date = new Date(value);
  const expired = date.getTime() <= Date.now();
  const formatted = date.toLocaleDateString("fr-FR", { dateStyle: "medium" });
  return expired ? `Expirée le ${formatted}` : formatted;
}

/**
 * "Clés API" — issuing and moderating the credentials that outside
 * platforms use to read the catalogue and analytics over
 * /api/external/v1.
 *
 * Lives under Développeur rather than Paramètres for the same reason the
 * section exists at all: this is operated by whoever runs the
 * integrations, not by whoever runs the shop. Gated on its own api_key
 * resource so issuing third-party credentials stays a separate grant from
 * the maintenance switches next to it.
 */
export default function ApiKeysPage() {
  const navigate = useNavigate();
  const { openConfirmModal } = useModal();
  const deleteKey = useDeleteApiKey();
  const developerTabs = useDeveloperTabs();
  const ability = useAppAbility();
  const canManage = ability.can("manage", "api_key");

  // Server-side paging, same shape as SystemLogsPage: the page number is
  // local state, the query re-runs on change, and placeholderData keeps
  // the previous rows on screen instead of flashing a spinner.
  const [page, setPage] = useState(1);
  const { data: keyPage, isLoading } = useApiKeys({ page, limit: 25 });
  const keys = keyPage?.data;
  const totalPages = keyPage?.meta.totalPages ?? 1;


  const openCreate = () => navigate("/backoffice/developer/api-keys/new");
  const openKey = (apiKey: ApiKey) =>
    navigate(`/backoffice/developer/api-keys/${apiKey.id}`);

  const handleDelete = (apiKey: ApiKey) => {
    openConfirmModal({
      icon: <Trash2 className="size-5" />,
      iconVariant: "danger",
      title: "Supprimer cette clé ?",
      description: `« ${apiKey.label} » sera définitivement supprimée et cessera immédiatement de fonctionner. Cette action est irréversible : pour une coupure réversible, désactivez-la plutôt.`,
      confirmLabel: "Supprimer",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await deleteKey.mutateAsync({ id: apiKey.id });
          toast.success("Clé supprimée");
        } catch (error) {
          toastApiError(error, "Impossible de supprimer cette clé.");
        }
      },
    });
  };

  const columns: Column<ApiKey>[] = [
    {
      key: "label",
      header: "Nom",
      width: "22%",
      render: (row) => (
        <div className="flex flex-col">
          <span className="text-body-sm font-semibold text-foreground">
            {row.label}
          </span>
          <span className="font-mono text-caption text-foreground-muted">
            {row.display_prefix}…
          </span>
        </div>
      ),
    },
    {
      key: "permissions",
      header: "Autorisations",
      width: "34%",
      // One chip per resource rather than a comma-joined list of
      // "resource:action" pairs: the pairs overflowed the column and read
      // as one long word. The full detail rides along as a title, and the
      // key's own page shows it properly.
      render: (row) => {
        if (row.permissions.length === 0) {
          return (
            <span className="text-body-sm text-foreground-muted">
              Aucune autorisation
            </span>
          );
        }

        const full = row.permissions
          .map((grant) => `${grant.resource} : ${grant.actions.join(", ")}`)
          .join(" · ");

        return (
          <div className="flex flex-wrap items-center gap-1.5" title={full}>
            {row.permissions.map((grant) => (
              <Badge key={grant.resource} tone="brand" size="sm">
                {grant.resource}
              </Badge>
            ))}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "État",
      width: "12%",
      render: (row) => (
        <StatusPill tone={STATUS_TONE[row.status]} icon={STATUS_ICON[row.status]}>
          {STATUS_LABEL[row.status]}
        </StatusPill>
      ),
    },
    {
      key: "last_used",
      header: "Dernière utilisation",
      width: "18%",
      render: (row) => (
        <span className="text-body-sm text-foreground-secondary">
          {formatUsed(row.last_used_at)}
        </span>
      ),
    },
    {
      key: "expires",
      header: "Expiration",
      width: "14%",
      render: (row) => (
        <span className="text-body-sm text-foreground-secondary">
          {formatExpiry(row.expires_at)}
        </span>
      ),
    },
  ];

  return (
    <RequirePermission action="read" resource="api_key">
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Développeur", to: "/backoffice/developer" },
          { label: "Clés API" },
        ]}
        title="Clés API"
        subtitle="Accès programmatique au catalogue et aux statistiques pour vos partenaires."
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus className="size-4" />
              Nouvelle clé
            </Button>
          ) : undefined
        }
      />

      <SubNav items={developerTabs} />

      <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : (keys?.length ?? 0) === 0 ? (
          <EmptyState
            icon={<KeyRound className="size-7 text-primary" />}
            title="Aucune clé API"
            description="Créez une clé pour donner à une plateforme externe un accès en lecture au catalogue et aux statistiques, limité à ce que vous cochez."
            action={
              canManage
                ? { label: "Créer une clé", onClick: openCreate }
                : undefined
            }
          />
        ) : (
          <>
          <DataTable
            columns={columns}
            data={keys ?? []}
            getRowId={(row) => String(row.id)}
            // No bulk action here, so the selection column would be a
            // checkbox that does nothing. DataTable turns it on by
            // default.
            selectable={false}
            // One server page per render, so the table must not slice it
            // again — the pager below is the only one.
            pageSize={25}
            onRowClick={openKey}
            // Same two entries as every other list here (Modifier /
            // Supprimer). The lifecycle actions — renouveler, désactiver,
            // révoquer — stay on the key's own page, where the usage
            // figures you would decide from are in front of you.
            actions={
              canManage
                ? (row) => (
                    <DropdownActionMenu
                      actions={[
                        {
                          label: "Modifier",
                          icon: <Pencil className="size-4" />,
                          onClick: () =>
                            navigate(
                              `/backoffice/developer/api-keys/${row.id}/edit`,
                            ),
                        },
                        {
                          label: "Supprimer",
                          icon: <Trash2 className="size-4" />,
                          destructive: true,
                          onClick: () => handleDelete(row),
                        },
                      ]}
                    />
                  )
                : undefined
            }
          />

          {totalPages > 1 && (
            <div className="flex justify-end">
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            </div>
          )}
          </>
        )}
      </div>
    </RequirePermission>
  );
}
