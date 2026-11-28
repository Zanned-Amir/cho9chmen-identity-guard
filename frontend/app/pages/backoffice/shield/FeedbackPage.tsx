import { useState } from "react";
import { useNavigate } from "react-router";
import { BadgeCheck, Ban, CheckCheck, MessageSquareWarning, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { ChipTabs, Pagination, SearchField, SegmentedControl, Spinner, StatusPill } from "@/components/ui";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { DataTable, type Column } from "@/features/backoffice/components/DataTable";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import type { ConfirmedFakeDomain, GuardFeedback } from "@/features/shield/api";
import {
  useConfirmGuardFeedback,
  useConfirmedFakeDomains,
  useGuardFeedback,
  useReviewGuardFeedback,
  useUnblockConfirmedFake,
} from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";
import { useModal } from "@/lib/context/ModalContext";
import { useDebounce } from "@/lib/hooks/useDebounce";

const CHOICE_OPTIONS = [
  { value: "", label: "Tous" },
  { value: "legitimate", label: "« Ce site est légitime »" },
  { value: "should_block", label: "« Cette page est fausse »" },
];

const CHOICE_LABEL = {
  legitimate: { tone: "success", label: "Site légitime selon l'utilisateur" },
  should_block: { tone: "error", label: "Page fausse selon l'utilisateur" },
} as const;

const VERDICT_LABEL = {
  allow: { tone: "success", label: "Autorisée" },
  warn: { tone: "warning", label: "Avertissement" },
  block: { tone: "error", label: "Bloquée" },
} as const;

const formatDate = (value: string) =>
  new Date(value).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

/** Confirmed fake pages: blocked for everyone, never published. Unblock fixes a mistaken confirmation. */
function ConfirmedView({ canReview }: { canReview: boolean }) {
  const { openConfirmModal } = useModal();
  const unblock = useUnblockConfirmedFake();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const { data, isLoading } = useConfirmedFakeDomains({ page, limit: 25, search: debouncedSearch });
  const rows = data?.data ?? [];
  const totalPages = data?.meta.totalPages ?? 1;

  const columns: Column<ConfirmedFakeDomain>[] = [
    {
      key: "domain",
      header: "Domaine bloqué",
      width: "34%",
      render: (row) => <span className="font-mono text-body-sm text-error">{row.domain}</span>,
    },
    {
      key: "brand",
      header: "Imite",
      width: "24%",
      render: (row) => <span className="text-body-sm text-foreground-secondary">{row.imitated_brand ?? "—"}</span>,
    },
    {
      key: "reports",
      header: "Signalements",
      width: "16%",
      render: (row) => <span className="text-label text-primary">{row.report_count}</span>,
    },
    {
      key: "date",
      header: "Confirmée le",
      width: "26%",
      render: (row) => <span className="text-body-sm text-foreground-secondary">{formatDate(row.created_at)}</span>,
    },
  ];

  const confirmUnblock = (row: ConfirmedFakeDomain) =>
    openConfirmModal({
      icon: <ShieldOff className="size-5" />,
      iconVariant: "danger",
      title: `Débloquer ${row.domain} ?`,
      description: "Le domaine ne sera plus bloqué au titre des signalements. Les règles et l'IA continuent de l'analyser normalement.",
      confirmLabel: "Débloquer",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await unblock.mutateAsync(row.id);
          toast.success(`${row.domain} débloqué`);
        } catch (error) {
          toastApiError(error, "Impossible de débloquer ce domaine.");
        }
      },
    });

  return (
    <>
      <SearchField
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
        placeholder="Rechercher un domaine…"
        className="max-w-sm"
      />
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Ban className="size-7 text-primary" />}
          title="Aucune page confirmée"
          description="Confirmez un signalement « Cette page est fausse » pour bloquer la saisie sur ce domaine chez tous les utilisateurs."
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
                ? (row) => (
                    <DropdownActionMenu
                      actions={[
                        {
                          label: "Débloquer",
                          icon: <ShieldOff className="size-4" />,
                          destructive: true,
                          onClick: () => confirmUnblock(row),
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
    </>
  );
}

/**
 * "Cho9chmen got this wrong" reports: one line per domain, with a counter.
 * A "fake page" report confirmed by the team joins the blocklist. No user, no URL, no IP.
 */
export default function FeedbackPage() {
  const navigate = useNavigate();
  const canReview = useAppAbility().can("update", "security");
  const review = useReviewGuardFeedback();
  const confirm = useConfirmGuardFeedback();
  const { openConfirmModal } = useModal();
  const [view, setView] = useState("reports");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [choice, setChoice] = useState<"" | GuardFeedback["choice"]>("");
  const debouncedSearch = useDebounce(search, 300);
  const { data, isLoading } = useGuardFeedback({ page, limit: 25, search: debouncedSearch, choice });
  const rows = data?.data ?? [];
  const totalPages = data?.meta.totalPages ?? 1;

  const markReviewed = async (row: GuardFeedback) => {
    try {
      await review.mutateAsync(row.id);
      toast.success(`Signalement ${row.domain} marqué comme traité`);
    } catch (error) {
      toastApiError(error, "Impossible de marquer ce signalement comme traité.");
    }
  };

  const confirmFake = (row: GuardFeedback) =>
    openConfirmModal({
      icon: <Ban className="size-5" />,
      iconVariant: "danger",
      title: `Confirmer que ${row.domain} est une fausse page ?`,
      description: `${row.count} signalement${row.count > 1 ? "s" : ""}. Jugez sur l'adresse et les signalements, sans ouvrir la page. Une fois confirmée, la saisie d'identifiants y sera bloquée pour tous les utilisateurs, avec la mention « signalée et confirmée ». Rien n'est publié.`,
      confirmLabel: "Confirmer : page fausse",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await confirm.mutateAsync({ id: row.id });
          toast.success(`${row.domain} est maintenant bloqué`);
        } catch (error) {
          toastApiError(error, "Impossible de confirmer ce signalement.");
        }
      },
    });

  const columns: Column<GuardFeedback>[] = [
    {
      key: "domain",
      header: "Domaine",
      width: "28%",
      render: (row) => <span className="font-mono text-body-sm text-foreground">{row.domain}</span>,
    },
    {
      key: "choice",
      header: "Ce que disent les utilisateurs",
      width: "26%",
      render: (row) => <StatusPill tone={CHOICE_LABEL[row.choice].tone}>{CHOICE_LABEL[row.choice].label}</StatusPill>,
    },
    {
      key: "verdict",
      header: "Décision du bouclier",
      width: "16%",
      render: (row) => (
        <StatusPill tone={VERDICT_LABEL[row.verdict_action].tone}>{VERDICT_LABEL[row.verdict_action].label}</StatusPill>
      ),
    },
    {
      key: "count",
      header: "Signalements",
      width: "12%",
      render: (row) => <span className="text-label text-primary">{row.count}</span>,
    },
    {
      key: "last",
      header: "Dernier",
      width: "18%",
      render: (row) => <span className="text-body-sm text-foreground-secondary">{formatDate(row.last_reported_at)}</span>,
    },
  ];

  return (
    <RequirePermission action="read" resource="security">
      <AdminPageHeader
        breadcrumbs={[{ label: "Tableau de bord", to: "/backoffice/overview/dashboard" }, { label: "Signalements d'erreur" }]}
        title="Signalements d'erreur"
        subtitle="Quand un utilisateur pense que Cho9chmen s'est trompé. Un compteur par domaine : jamais d'utilisateur, d'adresse complète ni d'IP."
      />

      <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
        <ChipTabs
          value={view}
          onValueChange={setView}
          tabs={[
            { value: "reports", label: "Signalements" },
            { value: "confirmed", label: "Pages confirmées fausses" },
          ]}
        />
        {view === "confirmed" ? (
          <ConfirmedView canReview={canReview} />
        ) : (
          <>
            <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-white p-4 text-body-sm text-foreground-secondary md:flex-row md:items-center md:gap-6">
              <span>
                <strong className="text-foreground">Site légitime bloqué ?</strong> Ajoutez son domaine aux domaines officiels de la marque.
              </span>
              <span>
                <strong className="text-foreground">Fausse page laissée passer ?</strong> « Confirmer : page fausse » la bloque pour tous, sans rien publier.
              </span>
            </div>

            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <SegmentedControl
                options={CHOICE_OPTIONS}
                value={choice}
                onChange={(value) => {
                  setChoice(value as typeof choice);
                  setPage(1);
                }}
              />
              <SearchField
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Rechercher un domaine…"
                className="max-w-sm"
              />
            </div>

            {isLoading ? (
              <div className="flex justify-center py-16">
                <Spinner />
              </div>
            ) : rows.length === 0 ? (
              <EmptyState
                icon={<MessageSquareWarning className="size-7 text-primary" />}
                title="Aucun signalement"
                description="Les signalements arrivent quand un utilisateur appuie sur « C'est une erreur » ou « Signaler cette page » dans l'extension ou l'application."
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
                      ? (row) => (
                          <DropdownActionMenu
                            actions={[
                              ...(row.choice === "should_block"
                                ? [
                                    {
                                      label: "Confirmer : page fausse",
                                      icon: <Ban className="size-4" />,
                                      destructive: true,
                                      onClick: () => confirmFake(row),
                                    },
                                  ]
                                : []),
                              {
                                label: "Ouvrir le registre des marques",
                                icon: <BadgeCheck className="size-4" />,
                                onClick: () => navigate("/backoffice/shield/brands"),
                              },
                              {
                                label: "Marquer comme traité",
                                icon: <CheckCheck className="size-4" />,
                                onClick: () => markReviewed(row),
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
          </>
        )}
      </div>
    </RequirePermission>
  );
}
