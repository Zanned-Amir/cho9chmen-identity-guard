import { useState } from "react";
import { useNavigate } from "react-router";
import { FilterToolbar } from "@/components/ui/filter-tool-bar";
import { Spinner, Button } from "@/components/ui";
import { ChevronRight, LogOut, MonitorSmartphone } from "lucide-react";
import { toast } from "sonner";
import { toastApiError } from "@/lib/api-error";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { EmptyState } from "@/components/common/EmptyState";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { TEAM_ROLE_SUBNAV } from "@/features/backoffice/team-role/navigation";
import {
  useSessionsInfinite,
  useRevokeSession,
  useCurrentSession,
  useRevokeAllSessions,
} from "@/features/backoffice/team-role/hooks";
import { SessionsTable } from "@/features/backoffice/team-role/components/SessionsTable";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { useModal } from "@/lib/context/ModalContext";
import type { TeamSession } from "@/features/backoffice/team-role/api";
import type { FilterGroup } from "@/features/backoffice/components/FilterPopover";
import { filterEq } from "@/lib/nestPaginateFilters";

const SESSION_STATUS_FILTER_GROUP: FilterGroup = {
  key: "is_active",
  label: "Statut",
  options: [
    { value: "all", label: "Toutes" },
    { value: filterEq("true"), label: "Actives" },
    { value: filterEq("false"), label: "Déconnectées" },
  ],
};

// Values mirror SESSION_SCOPE on the backend (sessions/types/session.types.ts).
const SESSION_SCOPE_FILTER_GROUP: FilterGroup = {
  key: "scope",
  label: "Portée",
  options: [
    { value: "all", label: "Toutes" },
    { value: filterEq("backoffice"), label: "Back-office" },
    { value: filterEq("storefront"), label: "Entreprises & membres" },
  ],
};

export default function SessionsPage() {
  const navigate = useNavigate();
  const ability = useAppAbility();
  const canManage = ability.can("delete", "sessions");
  const { openConfirmModal } = useModal();

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useSessionsInfinite({ search, limit: 20, filters });
  const { data: currentSession } = useCurrentSession();
  const revokeSession = useRevokeSession();
  const revokeAllSessions = useRevokeAllSessions();

  const handleRevoke = async (session: TeamSession) => {
    try {
      await revokeSession.mutateAsync(session.id);
      toast.success("Session déconnectée");
    } catch (error) {
      toastApiError(error, "Impossible de déconnecter cette session.");
    }
  };

  const handleRevokeAll = (includeCurrentSession: boolean) => {
    openConfirmModal({
      icon: <LogOut className="size-5" />,
      iconVariant: "danger",
      title: includeCurrentSession
        ? "Tout déconnecter ?"
        : "Tout déconnecter sauf cet appareil ?",
      description: includeCurrentSession
        ? "Toutes les sessions actives du backoffice, y compris la vôtre, seront déconnectées. Chacun devra se reconnecter."
        : "Toutes les sessions actives seront déconnectées, sauf celle de cet appareil. Les autres membres devront se reconnecter.",
      confirmLabel: "Tout déconnecter",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await revokeAllSessions.mutateAsync(includeCurrentSession);
          toast.success("Sessions déconnectées");
        } catch (error) {
          toastApiError(error, "Impossible de déconnecter les sessions.");
        }
      },
    });
  };

  const sessions = data?.pages.flatMap((page) => page.data) ?? [];
  const totalCount = data?.pages.at(-1)?.meta.totalItems;
  const activeSessions = sessions.filter((s) => s.is_active);
  const activeMemberCount = new Set(activeSessions.map((s) => s.user_id)).size;

  return (
    <RequirePermission action="read" resource="sessions">
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Équipe & rôles", to: "/backoffice/team/members" },
          { label: "Sessions" },
        ]}
        title="Sessions & appareils"
        subtitle="Voyez qui est connecté, sur quel appareil, et déconnectez à distance."
        actions={
          canManage && (
            <Button
              variant="primary"
              onClick={() => handleRevokeAll(true)}
            >
              Tout déconnecter
            </Button>
          )
        }
      />

      <SubNav items={TEAM_ROLE_SUBNAV} />

      <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8">
        <FilterToolbar
          searchPlaceholder="Que recherchez-vous ?"
          onSearchChange={setSearch}
          filterGroups={[SESSION_STATUS_FILTER_GROUP, SESSION_SCOPE_FILTER_GROUP]}
          filterValues={filters}
          onApplyFilters={setFilters}
        />

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : isError ? (
          <p className="py-16 text-center text-body-sm text-error">
            Impossible de charger les sessions.
          </p>
        ) : sessions.length === 0 ? (
          <EmptyState
            icon={<MonitorSmartphone className="h-8 w-8 text-primary" />}
            title="Aucune session active"
            description="Les sessions connectées au backoffice apparaîtront ici."
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-body-sm text-foreground-secondary">
                <span className="font-semibold text-foreground">
                  {activeSessions.length} session
                  {activeSessions.length > 1 ? "s" : ""} active
                  {activeSessions.length > 1 ? "s" : ""}
                </span>
                {" · "}
                {activeMemberCount} membre{activeMemberCount > 1 ? "s" : ""}{" "}
                connecté{activeMemberCount > 1 ? "s" : ""}
              </p>

              {canManage && (
                <button
                  type="button"
                  onClick={() => handleRevokeAll(false)}
                  className="text-body-sm font-medium text-accent hover:underline"
                >
                  Tout déconnecter sauf cet appareil<ChevronRight className="ml-1 inline size-[1em] shrink-0 align-[-0.125em]" />
                </button>
              )}
            </div>

            <SessionsTable
              sessions={sessions}
              canManage={canManage}
              currentSessionId={currentSession?.id ?? null}
              onRowClick={(session) =>
                navigate(`/backoffice/team/sessions/${session.id}`)
              }
              onRevoke={handleRevoke}
              pagination="pages"
              hasNextPage={hasNextPage}
              isFetchingNextPage={isFetchingNextPage}
              onLoadMore={fetchNextPage}
              totalCount={totalCount}
            />
          </>
        )}
      </div>
    </RequirePermission>
  );
}
