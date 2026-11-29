import { useState } from "react";
import { BadgeCheck, Building2, CircleDashed, ShieldCheck, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { ChipTabs, Pagination, SearchField, Spinner, StatusPill } from "@/components/ui";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { DataTable, type Column } from "@/features/backoffice/components/DataTable";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import type { OrganizationGuardSummary } from "@/features/shield/api";
import { useApproveOrganizationDomains, useOrganizationGuardSummaries } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";
import { useModal } from "@/lib/context/ModalContext";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { cn } from "@/lib/utils";

const pendingOf = (row: OrganizationGuardSummary) =>
  row.login_domains.filter((d) => !row.approved_login_domains.includes(d));

/**
 * Companies using the guard. A company's login domains protect its own staff at once,
 * but join the shared registry (and block copies for everyone) only after our team approves them.
 */
export default function CompaniesPage() {
  const ability = useAppAbility();
  const canEdit = ability.can("update", "security");
  const { openConfirmModal } = useModal();
  const approve = useApproveOrganizationDomains();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [view, setView] = useState("all");
  const debouncedSearch = useDebounce(search, 300);
  const { data, isLoading } = useOrganizationGuardSummaries({ page, limit: 25, search: debouncedSearch });
  const companies = data?.data ?? [];
  const pendingCount = companies.filter((c) => pendingOf(c).length > 0).length;
  const rows = view === "pending" ? companies.filter((c) => pendingOf(c).length > 0) : companies;
  const totalPages = data?.meta.totalPages ?? 1;

  const saveApproved = async (row: OrganizationGuardSummary, domains: string[], message: string) => {
    try {
      await approve.mutateAsync({ id: row.id, domains });
      toast.success(message);
    } catch (error) {
      toastApiError(error, "Impossible de mettre à jour les domaines.");
    }
  };

  const toggleDomain = (row: OrganizationGuardSummary, domain: string) => {
    if (!canEdit) return;
    const approved = row.approved_login_domains.includes(domain);
    const name = row.organization?.name ?? "cette entreprise";
    openConfirmModal({
      icon: approved ? <Undo2 className="size-5" /> : <BadgeCheck className="size-5" />,
      iconVariant: approved ? "danger" : "warning",
      title: approved ? `Retirer l'approbation de ${domain} ?` : `Approuver ${domain} ?`,
      description: approved
        ? `Ce domaine restera reconnu pour les employés de ${name}, mais ses copies ne seront plus bloquées pour les autres utilisateurs.`
        : `Vérifiez d'abord que ${domain} appartient bien à ${name} (site officiel, enregistrement DNS, contact). Une fois approuvé, toute imitation sera bloquée pour tous les utilisateurs.`,
      confirmLabel: approved ? "Retirer" : "Approuver",
      confirmVariant: approved ? "danger" : "primary",
      onConfirm: () =>
        saveApproved(
          row,
          approved ? row.approved_login_domains.filter((d) => d !== domain) : [...row.approved_login_domains, domain],
          approved ? "Approbation retirée" : "Domaine approuvé",
        ),
    });
  };

  const columns: Column<OrganizationGuardSummary>[] = [
    {
      key: "name",
      header: "Entreprise",
      width: "22%",
      render: (row) => (
        <div className="flex flex-col">
          <span className="text-body-sm font-semibold text-foreground">{row.organization?.name ?? `#${row.organization_id}`}</span>
          <span className="text-caption text-foreground-muted">{row.mode === "block" ? "Mode blocage" : "Avertissement seul"}</span>
        </div>
      ),
    },
    {
      key: "domains",
      header: "Pages de connexion",
      width: "40%",
      render: (row) =>
        row.login_domains.length === 0 ? (
          <span className="text-body-sm text-foreground-muted">Aucun domaine déclaré</span>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {row.login_domains.map((domain) => {
              const approved = row.approved_login_domains.includes(domain);
              return (
                <button
                  key={domain}
                  type="button"
                  disabled={!canEdit}
                  onClick={(event) => {
                    event.stopPropagation();
                    toggleDomain(row, domain);
                  }}
                  title={approved ? "Approuvé : cliquez pour retirer" : "À vérifier : cliquez pour approuver"}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-caption transition-colors",
                    approved
                      ? "border-green-300 bg-green-50 text-green-700 hover:border-green-500"
                      : "border-amber-300 bg-amber-50 text-amber-700 hover:border-amber-500",
                    !canEdit && "cursor-default",
                  )}
                >
                  {approved ? <BadgeCheck className="size-3.5" /> : <CircleDashed className="size-3.5" />}
                  {domain}
                </button>
              );
            })}
          </div>
        ),
    },
    {
      key: "setup",
      header: "Configuration",
      width: "22%",
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <StatusPill tone={row.alert_email || row.alert_webhook_hint ? "success" : "neutral"}>Alertes</StatusPill>
          <StatusPill tone={row.ai_key_status === "connected" ? "success" : row.ai_key_status === "rejected" ? "error" : "neutral"}>
            Clé IA
          </StatusPill>
        </div>
      ),
    },
    {
      key: "status",
      header: "Revue",
      width: "16%",
      render: (row) => {
        const pending = pendingOf(row).length;
        if (row.login_domains.length === 0) return <StatusPill tone="neutral">—</StatusPill>;
        return pending > 0 ? (
          <StatusPill tone="warning">{pending} à vérifier</StatusPill>
        ) : (
          <StatusPill tone="success">Vérifiée</StatusPill>
        );
      },
    },
  ];

  return (
    <RequirePermission action="read" resource="security">
      <AdminPageHeader
        breadcrumbs={[{ label: "Tableau de bord", to: "/backoffice/overview/dashboard" }, { label: "Entreprises" }]}
        title="Entreprises"
        subtitle="Les entreprises qui protègent leurs employés. Leurs pages de connexion protègent leur équipe tout de suite, et rejoignent le registre partagé seulement après votre vérification."
      />

      <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <ChipTabs
            value={view}
            onValueChange={setView}
            tabs={[
              { value: "all", label: "Toutes", count: companies.length },
              { value: "pending", label: "À vérifier", count: pendingCount },
            ]}
          />
          <SearchField
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Rechercher une entreprise…"
            className="max-w-sm"
          />
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-border-subtle bg-background-subtle px-4 py-3 text-body-sm text-foreground-secondary">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-info" />
          <p>
            Pourquoi vérifier ? N'importe qui peut déclarer un domaine. Un domaine approuvé devient « officiel » pour tous les
            utilisateurs : approuvez-le seulement si vous avez confirmé qu'il appartient à l'entreprise.
          </p>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Building2 className="size-7 text-primary" />}
            title={view === "pending" ? "Rien à vérifier" : "Aucune entreprise"}
            description={
              view === "pending"
                ? "Tous les domaines déclarés ont été vérifiés."
                : "Les entreprises apparaissent ici dès qu'elles configurent leur protection dans la console."
            }
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={rows}
              getRowId={(row) => String(row.id)}
              selectable={false}
              pageSize={25}
              actions={
                canEdit
                  ? (row) => (
                      <DropdownActionMenu
                        actions={[
                          {
                            label: "Tout approuver",
                            icon: <BadgeCheck className="size-4" />,
                            onClick: () =>
                              openConfirmModal({
                                icon: <BadgeCheck className="size-5" />,
                                iconVariant: "warning",
                                title: `Approuver les ${row.login_domains.length} domaines ?`,
                                description: `Confirmez que ${row.login_domains.join(", ")} appartiennent bien à ${row.organization?.name ?? "cette entreprise"}.`,
                                confirmLabel: "Tout approuver",
                                onConfirm: () => saveApproved(row, row.login_domains, "Domaines approuvés"),
                              }),
                          },
                          {
                            label: "Tout retirer",
                            icon: <Undo2 className="size-4" />,
                            destructive: true,
                            onClick: () => void saveApproved(row, [], "Approbations retirées"),
                          },
                        ]}
                      />
                    )
                  : undefined
              }
            />
            {totalPages > 1 && (
              <div className="flex justify-end">
                <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
              </div>
            )}
          </>
        )}
      </div>
    </RequirePermission>
  );
}
