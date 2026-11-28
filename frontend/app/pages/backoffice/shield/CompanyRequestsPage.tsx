import { Building2, CheckCircle2, ExternalLink, Plus, XCircle } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { Button, Pagination, SearchField, SegmentedControl, Spinner, StatusPill } from "@/components/ui";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { DataTable, type Column } from "@/features/backoffice/components/DataTable";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import type { CompanyRequest, CompanyRequestStatus } from "@/features/shield/api";
import { CreateCompanyCard } from "@/features/shield/components/CreateCompanyCard";
import { useApproveCompanyRequest, useCompanyRequests, useRejectCompanyRequest } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";
import { useModal } from "@/lib/context/ModalContext";
import { useDebounce } from "@/lib/hooks/useDebounce";

const STATUS_OPTIONS = [
  { value: "pending", label: "À traiter" },
  { value: "created", label: "Créées" },
  { value: "rejected", label: "Refusées" },
  { value: "", label: "Toutes" },
];

const STATUS_PILL = {
  pending: { tone: "warning", label: "À traiter" },
  created: { tone: "success", label: "Entreprise créée" },
  rejected: { tone: "neutral", label: "Refusée" },
} as const;

const formatDate = (value: string) =>
  new Date(value).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

/** Companies that asked for an account on the public form; our team creates their console from here. */
export default function CompanyRequestsPage() {
  const navigate = useNavigate();
  const canReview = useAppAbility().can("update", "security");
  const { openConfirmModal } = useModal();
  const approve = useApproveCompanyRequest();
  const reject = useRejectCompanyRequest();

  const [creating, setCreating] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CompanyRequestStatus | "">("pending");
  const debouncedSearch = useDebounce(search, 300);
  const { data, isLoading } = useCompanyRequests({ page, limit: 25, search: debouncedSearch, status });
  const rows = data?.data ?? [];
  const totalPages = data?.meta.totalPages ?? 1;

  const confirmCreate = (row: CompanyRequest) =>
    openConfirmModal({
      icon: <Building2 className="size-5" />,
      title: `Créer l'entreprise « ${row.company_name} » ?`,
      description: `${row.contact_name} (${row.contact_email}) en devient propriétaire.${
        row.login_domain ? ` La page ${row.login_domain} est ajoutée à ses pages de connexion (à vérifier dans Entreprises).` : ""
      } S'il n'a pas encore de compte, il reçoit un e-mail pour choisir son mot de passe.`,
      confirmLabel: "Créer l'entreprise",
      onConfirm: async () => {
        try {
          const result = await approve.mutateAsync({ id: row.id });
          toast.success(
            result.new_account
              ? `${row.company_name} créée. ${row.contact_email} a reçu le lien pour choisir son mot de passe.`
              : `${row.company_name} créée et rattachée au compte existant de ${row.contact_email}.`,
          );
        } catch (error) {
          toastApiError(error, "Impossible de créer cette entreprise.");
        }
      },
    });

  const confirmReject = (row: CompanyRequest) =>
    openConfirmModal({
      icon: <XCircle className="size-5" />,
      iconVariant: "danger",
      title: `Refuser la demande de « ${row.company_name} » ?`,
      description: "La demande est archivée dans l'onglet Refusées. Aucun e-mail n'est envoyé.",
      confirmLabel: "Refuser",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await reject.mutateAsync({ id: row.id, review_note: "Refusée depuis le backoffice" });
          toast.success("Demande refusée");
        } catch (error) {
          toastApiError(error, "Impossible de refuser cette demande.");
        }
      },
    });

  const columns: Column<CompanyRequest>[] = [
    {
      key: "company",
      header: "Entreprise",
      width: "26%",
      render: (row) => (
        <div className="flex flex-col">
          <span className="text-label text-foreground">{row.company_name}</span>
          {row.login_domain && <span className="font-mono text-caption text-foreground-secondary">{row.login_domain}</span>}
        </div>
      ),
    },
    {
      key: "contact",
      header: "Contact",
      width: "28%",
      render: (row) => (
        <div className="flex flex-col">
          <span className="text-body-sm text-foreground">{row.contact_name}</span>
          <span className="text-caption text-foreground-secondary">
            {row.contact_email}
            {row.contact_phone ? ` · ${row.contact_phone}` : ""}
          </span>
        </div>
      ),
    },
    {
      key: "employees",
      header: "Employés",
      width: "10%",
      render: (row) => <span className="text-body-sm text-foreground">{row.employees ?? "—"}</span>,
    },
    {
      key: "message",
      header: "Message",
      width: "18%",
      render: (row) => (
        <span className="line-clamp-2 text-body-sm text-foreground-secondary" title={row.message ?? undefined}>
          {row.message ?? "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Statut",
      width: "18%",
      render: (row) => (
        <div className="flex flex-col gap-1">
          <StatusPill tone={STATUS_PILL[row.status].tone}>{STATUS_PILL[row.status].label}</StatusPill>
          <span className="text-caption text-foreground-muted">{formatDate(row.created_at)}</span>
        </div>
      ),
    },
  ];

  return (
    <RequirePermission action="read" resource="security">
      <AdminPageHeader
        breadcrumbs={[{ label: "Tableau de bord", to: "/backoffice/overview/dashboard" }, { label: "Demandes d'entreprise" }]}
        title="Demandes d'entreprise"
        subtitle="Les entreprises sont créées uniquement ici : depuis une demande reçue sur le site, ou directement. Le contact devient propriétaire de la console."
        actions={
          canReview && !creating ? (
            <Button type="button" onClick={() => setCreating(true)}>
              <Plus className="size-4" aria-hidden />
              Créer une entreprise
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
        {creating && <CreateCompanyCard onDone={() => setCreating(false)} />}

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <SegmentedControl
            options={STATUS_OPTIONS}
            value={status}
            onChange={(value) => {
              setStatus(value as typeof status);
              setPage(1);
            }}
          />
          <SearchField
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Rechercher une entreprise ou un e-mail…"
            className="max-w-sm"
          />
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Building2 className="size-7 text-primary" />}
            title={status === "pending" ? "Aucune demande à traiter" : "Aucune demande"}
            description="Les demandes arrivent depuis la page « Demander un compte entreprise » du site (cho9chmen.tech/entreprises/demande)."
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
                canReview
                  ? (row) =>
                      row.status === "pending" ? (
                        <DropdownActionMenu
                          actions={[
                            { label: "Créer l'entreprise", icon: <CheckCircle2 className="size-4" />, onClick: () => confirmCreate(row) },
                            { label: "Refuser", icon: <XCircle className="size-4" />, destructive: true, onClick: () => confirmReject(row) },
                          ]}
                        />
                      ) : row.status === "created" ? (
                        <DropdownActionMenu
                          actions={[
                            {
                              label: "Voir dans Entreprises",
                              icon: <ExternalLink className="size-4" />,
                              onClick: () => navigate("/backoffice/shield/companies"),
                            },
                          ]}
                        />
                      ) : null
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
