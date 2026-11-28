import { useParams, useNavigate } from "react-router";
import { Spinner } from "@/components/ui/spinner";
import { Avatar, Button, StatusPill } from "@/components/ui";
import { LogOut, MonitorSmartphone } from "lucide-react";
import { toast } from "sonner";
import { toastApiError } from "@/lib/api-error";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { TEAM_ROLE_SUBNAV } from "@/features/backoffice/team-role/navigation";
import { useModal } from "@/lib/context/ModalContext";
import {
  useSession,
  useCurrentSession,
  useSessionsByUserInfinite,
  useRevokeSession,
  useRevokeAllSessionsForUser,
} from "@/features/backoffice/team-role/hooks";
import { SessionsTable } from "@/features/backoffice/team-role/components/SessionsTable";
import { SessionDetailsCard } from "@/features/backoffice/team-role/components/SessionDetailsCard";
import { useAppAbility } from "@/features/auth/AbilityContext";
import type { TeamSession } from "@/features/backoffice/team-role/api";
import { RequirePermission } from "@/features/auth/components/RequirePermission";

function SessionDetailsPageContent() {
  const { session_id } = useParams();
  const navigate = useNavigate();
  const { openConfirmModal } = useModal();
  const ability = useAppAbility();
  const canManage = ability.can("delete", "sessions");

  const sessionId = session_id ? Number(session_id) : null;
  const { data: session, isLoading: isLoadingSession } = useSession(sessionId);
  const { data: currentSession } = useCurrentSession();
  const userId = session?.user_id ?? null;

  const {
    data: sessionsPage,
    isLoading: isLoadingList,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useSessionsByUserInfinite(userId, { limit: 20 });
  const revokeSession = useRevokeSession();
  const revokeAllForUser = useRevokeAllSessionsForUser();

  const handleRevoke = async (target: TeamSession) => {
    try {
      await revokeSession.mutateAsync(target.id);
      toast.success("Session déconnectée");
    } catch (error) {
      toastApiError(error, "Impossible de déconnecter cette session.");
    }
  };

  const handleRevokeAll = () => {
    if (!userId) return;
    openConfirmModal({
      icon: <LogOut className="size-5" />,
      iconVariant: "danger",
      title: "Déconnecter toutes les sessions ?",
      description:
        "Ce membre devra se reconnecter sur tous ses appareils pour continuer à utiliser le backoffice.",
      confirmLabel: "Tout déconnecter",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await revokeAllForUser.mutateAsync({ user_id: userId, include_current_session: true });
          toast.success("Toutes les sessions ont été déconnectées");
        } catch (error) {
          toastApiError(error, "Impossible de déconnecter les sessions.");
        }
      },
    });
  };

  const memberName = session?.user?.full_name ?? `Utilisateur #${session?.user_id ?? ""}`;
  const memberRole = session?.user?.roles?.[0];
  const sessions = sessionsPage?.pages.flatMap((page) => page.data) ?? [];
  const totalCount = sessionsPage?.pages.at(-1)?.meta.totalItems;
  const hasActiveSessions = sessions.some((s) => s.is_active);

  if (isLoadingSession) {
    return (
      <div className="flex justify-center py-24">
        <Spinner />
      </div>
    );
  }

  return (
    <>
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Équipe & rôles", to: "/backoffice/team/members" },
          { label: "Sessions", to: "/backoffice/team/sessions" },
          { label: memberName },
        ]}
        title={`Session #${session?.id ?? ""} · ${memberName}`}
        subtitle="Le détail complet de cette session, puis les autres sessions de ce membre."
        actions={
          canManage &&
          hasActiveSessions && (
            <Button variant="danger" onClick={handleRevokeAll}>
              <LogOut className="size-4" />
              Déconnecter toutes les sessions
            </Button>
          )
        }
      />

      <SubNav items={TEAM_ROLE_SUBNAV} />

      <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8">
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-white p-4">
          <Avatar name={memberName} size="md" />
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="text-body font-medium text-foreground">
                {memberName}
              </span>
              {memberRole && (
                <StatusPill tone="info">
                  {memberRole.label ?? memberRole.name}
                </StatusPill>
              )}
            </div>
            <span className="text-body-sm text-foreground-muted">
              {session?.user?.email}
            </span>
          </div>
        </div>

        {session && (
          <SessionDetailsCard
            session={session}
            isCurrent={currentSession?.id === session.id}
          />
        )}

        <div className="flex flex-col gap-3">
          <h2 className="text-h4 text-foreground">
            Autres sessions de ce membre
          </h2>

        {isLoadingList ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : sessions.length === 0 ? (
          <EmptyState
            icon={<MonitorSmartphone className="h-8 w-8 text-primary" />}
            title="Aucune session"
            description="Ce membre n'a aucune session enregistrée."
          />
        ) : (
          <SessionsTable
            sessions={sessions}
            canManage={canManage}
            showMemberColumn={false}
            currentSessionId={currentSession?.id ?? null}
            onRevoke={handleRevoke}
            pagination="infinite"
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={fetchNextPage}
            totalCount={totalCount}
          />
        )}
        </div>

        <Button
          type="button"
          variant="secondary"
          className="self-start"
          onClick={() => navigate("/backoffice/team/sessions")}
        >
          Retour aux sessions
        </Button>
      </div>
    </>
  );
}

/** Gated on sessions:read — the same resource this page already checks
 * for its own actions. The sidebar hides the section without it, but the
 * route stayed reachable by URL. */
export default function SessionDetailsPage() {
  return (
    <RequirePermission action="read" resource="sessions">
      <SessionDetailsPageContent />
    </RequirePermission>
  );
}
