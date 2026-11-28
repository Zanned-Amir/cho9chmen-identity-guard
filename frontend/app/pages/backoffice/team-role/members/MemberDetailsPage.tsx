import { useParams, useNavigate } from "react-router";
import { toast } from "sonner";
import { toastApiError } from "@/lib/api-error";
import {
  Mail,
  Phone,
  Pencil,
  KeyRound,
  UserX,
  UserCheck,
  Trash2,
  LogOut,
  MonitorSmartphone,
  ScrollText,
  UsersRound,
  ShieldCheck,
} from "lucide-react";
import { Avatar, Button, Card, StatusPill } from "@/components/ui";
import { Spinner } from "@/components/ui/spinner";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import { EmptyState } from "@/components/common/EmptyState";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { TEAM_ROLE_SUBNAV } from "@/features/backoffice/team-role/navigation";
import { useModal } from "@/lib/context/ModalContext";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { useAuthStore } from "@/features/auth/store";
import { usePublicStoreConfig } from "@/features/config/hooks";
import { filterEq } from "@/lib/nestPaginateFilters";
import {
  useMember,
  useSuspendMember,
  useUnsuspendMember,
  useResetMemberPassword,
  useUpdateMember,
  useRemoveMember,
  useCurrentSession,
  useSessionsByUserInfinite,
  useRevokeSession,
  useRevokeAllSessionsForUser,
  useAdminActivityLog,
  useAssignMemberRoles,
} from "@/features/backoffice/team-role/hooks";
import { SessionsTable } from "@/features/backoffice/team-role/components/SessionsTable";
import { ActivityLogTable } from "@/features/backoffice/team-role/components/ActivityLogTable";
import { SuspendUserModal } from "@/features/backoffice/components/SuspendUserModal";
import { ResetUserPasswordModal } from "@/features/backoffice/components/ResetUserPasswordModal";
import { ChangeMemberRoleModal } from "@/features/backoffice/components/ChangeMemberRoleModal";
import { EditUserModal } from "@/features/backoffice/components/EditUserModal";
import {
  formatRelativeTime,
  resolveMemberDisplayStatus,
  MEMBER_STATUS_LABELS,
  MEMBER_STATUS_CLASSNAMES,
} from "@/features/backoffice/team-role/utils";
import type {
  Member,
  SuspendMemberPayload,
  ResetMemberPasswordPayload,
  UpdateMemberPayload,
  TeamSession,
} from "@/features/backoffice/team-role/api";
import { cn } from "@/lib/utils";
import { RequirePermission } from "@/features/auth/components/RequirePermission";

function formatDate(date: string | null): string {
  if (!date) return "Date inconnue";
  return new Date(date).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function MemberDetailsPageContent() {
  const { id } = useParams();
  const memberId = id ? Number(id) : null;
  const { data: member, isLoading } = useMember(memberId);

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner />
      </div>
    );
  }

  if (!member) {
    return (
      <div className="px-4 md:px-8 py-16">
        <EmptyState
          icon={<UsersRound className="h-8 w-8 text-primary" />}
          title="Membre introuvable"
          description="Ce membre n'existe pas ou a été retiré."
        />
      </div>
    );
  }

  return <MemberDetails key={member.id} member={member} />;
}

function MemberDetails({ member }: { member: Member }) {
  const navigate = useNavigate();
  const { openModal, closeModal, openConfirmModal } = useModal();
  const ability = useAppAbility();
  const canManage = ability.can("update", "users");
  // Admin/super_admin only by default (see roles.json) — a separate grant
  // from users:update on purpose, so editing a member's profile doesn't
  // automatically let you hand out roles too.
  const canAssignRole = ability.can("assign_role", "users");
  // UserLevelGuard refuses every one of these — update, suspend/unsuspend,
  // reset-password, assign_role, remove — the instant the target is your
  // own account ("You cannot modify your own user account"), regardless
  // of permissions. Showing the buttons anyway just meant clicking them
  // always failed with a confusing 403 on what looked like a normal
  // action — hidden entirely here instead.
  const me = useAuthStore((state) => state.me);
  const isSelf = member.id === me?.id;
  const { data: publicConfig } = usePublicStoreConfig();

  const suspendMember = useSuspendMember();
  const unsuspendMember = useUnsuspendMember();
  const resetMemberPassword = useResetMemberPassword();
  const updateMember = useUpdateMember();
  const removeMember = useRemoveMember();
  const assignMemberRoles = useAssignMemberRoles();

  const { data: currentSession } = useCurrentSession();
  const {
    data: sessionsPage,
    isLoading: isLoadingSessions,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useSessionsByUserInfinite(member.id, { limit: 10 });
  const revokeSession = useRevokeSession();
  const revokeAllForUser = useRevokeAllSessionsForUser();

  const { data: activityPage, isLoading: isLoadingActivity } = useAdminActivityLog({
    limit: 5,
    filters: { actor_id: filterEq(String(member.id)) },
  });

  const displayStatus = resolveMemberDisplayStatus(member);
  const roleLabel = member.roles?.[0]?.label ?? member.roles?.[0]?.name;
  const sessions = sessionsPage?.pages.flatMap((page) => page.data) ?? [];
  const totalSessions = sessionsPage?.pages.at(-1)?.meta.totalItems;
  const hasActiveSessions = sessions.some((s) => s.is_active);
  const activityEntries = activityPage?.data ?? [];

  const handleSuspend = () => {
    openModal(
      <SuspendUserModal
        userName={member.full_name}
        accessLabel="au backoffice"
        onCancel={closeModal}
        onConfirm={async (payload: SuspendMemberPayload) => {
          try {
            await suspendMember.mutateAsync({ id: member.id, payload });
            toast.success("Membre suspendu");
            closeModal();
          } catch (error) {
            toastApiError(error, "Impossible de suspendre ce membre");
          }
        }}
      />,
      { size: "sm", bare: true },
    );
  };

  const handleUnsuspend = async () => {
    try {
      await unsuspendMember.mutateAsync(member.id);
      toast.success("Membre réactivé");
    } catch (error) {
      toastApiError(error, "Impossible de réactiver ce membre");
    }
  };

  const handleResetPassword = () => {
    openModal(
      <ResetUserPasswordModal
        userName={member.full_name}
        userEmail={member.email}
        passwordPolicy={publicConfig?.backoffice_password_policy}
        onCancel={closeModal}
        onConfirm={async (payload: ResetMemberPasswordPayload) => {
          try {
            await resetMemberPassword.mutateAsync({ id: member.id, payload });
            toast.success(
              payload.auto_generate_password
                ? "Mot de passe temporaire envoyé par e-mail"
                : "Mot de passe réinitialisé",
            );
            closeModal();
          } catch (error) {
            toastApiError(error, "Impossible de réinitialiser ce mot de passe.");
          }
        }}
      />,
      { size: "sm", bare: true },
    );
  };

  const handleChangeRole = () => {
    openModal(
      <ChangeMemberRoleModal
        userName={member.full_name}
        currentRoleId={member.roles?.[0]?.id}
        onCancel={closeModal}
        onConfirm={async (roleId: number) => {
          try {
            await assignMemberRoles.mutateAsync({
              id: member.id,
              role_ids: [roleId],
            });
            toast.success("Rôle modifié");
            closeModal();
          } catch (error) {
            const message =
              (error as { response?: { data?: { message?: string } } })
                ?.response?.data?.message ??
              "Impossible de modifier le rôle de ce membre.";
            toast.error(message);
          }
        }}
      />,
      { size: "sm", bare: true },
    );
  };

  const handleEdit = () => {
    openModal(
      <EditUserModal
        fullName={member.full_name}
        phoneNumber={member.phone_number}
        isVerified={member.is_verified}
        isM2faEnabled={member.is_m2fa_enabled}
        onCancel={closeModal}
        onConfirm={async (payload: UpdateMemberPayload) => {
          try {
            await updateMember.mutateAsync({ id: member.id, payload });
            toast.success("Informations mises à jour");
            closeModal();
          } catch (error) {
            toastApiError(error, "Impossible de mettre à jour ce membre.");
          }
        }}
      />,
      { size: "sm", bare: true },
    );
  };

  const handleRemove = () => {
    openConfirmModal({
      icon: <Trash2 className="size-5" />,
      iconVariant: "danger",
      title: "Retirer ce membre ?",
      description: `${member.full_name} perdra immédiatement l'accès au backoffice. Cette action est réversible depuis la corbeille des utilisateurs.`,
      confirmLabel: "Retirer",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await removeMember.mutateAsync(member.id);
          toast.success("Membre retiré");
          navigate("/backoffice/team/members");
        } catch (error) {
          toastApiError(error, "Impossible de retirer ce membre");
        }
      },
    });
  };

  const handleRevokeSession = async (target: TeamSession) => {
    try {
      await revokeSession.mutateAsync(target.id);
      toast.success("Session déconnectée");
    } catch (error) {
      toastApiError(error, "Impossible de déconnecter cette session.");
    }
  };

  const handleRevokeAllSessions = () => {
    openConfirmModal({
      icon: <LogOut className="size-5" />,
      iconVariant: "danger",
      title: "Déconnecter toutes les sessions ?",
      description: `${member.full_name} devra se reconnecter sur tous ses appareils pour continuer à utiliser le backoffice.`,
      confirmLabel: "Tout déconnecter",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await revokeAllForUser.mutateAsync({
            user_id: member.id,
            include_current_session: true,
          });
          toast.success("Toutes les sessions ont été déconnectées");
        } catch (error) {
          toastApiError(error, "Impossible de déconnecter les sessions.");
        }
      },
    });
  };

  return (
    <>
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Équipe & rôles", to: "/backoffice/team/members" },
          { label: member.full_name },
        ]}
        title="Fiche membre"
        subtitle="Rôle, sessions et activité de ce membre."
        actions={
          canManage && !isSelf && (
            <div className="flex items-center gap-3">
              {displayStatus === "suspended" ? (
                <Button variant="secondary" onClick={handleUnsuspend}>
                  <UserCheck className="size-4" />
                  Réactiver
                </Button>
              ) : (
                <Button variant="secondary" onClick={handleSuspend}>
                  <UserX className="size-4" />
                  Suspendre
                </Button>
              )}
              <DropdownActionMenu
                actions={[
                  {
                    label: "Modifier les informations",
                    icon: <Pencil className="size-4" />,
                    onClick: handleEdit,
                  },
                  {
                    label: "Réinitialiser le mot de passe",
                    icon: <KeyRound className="size-4" />,
                    onClick: handleResetPassword,
                  },
                  ...(canAssignRole
                    ? [
                        {
                          label: "Changer le rôle",
                          icon: <ShieldCheck className="size-4" />,
                          onClick: handleChangeRole,
                        },
                      ]
                    : []),
                  { type: "divider" as const },
                  {
                    label: "Retirer le membre",
                    icon: <Trash2 className="size-4" />,
                    destructive: true,
                    onClick: handleRemove,
                  },
                ]}
              />
            </div>
          )
        }
      />

      <SubNav items={TEAM_ROLE_SUBNAV} />

      <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8">
        <Card elevation="flat" padding="md">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar name={member.full_name} size="lg" />
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-h4 text-foreground">{member.full_name}</h2>
                  <span
                    className={cn(
                      "text-body-sm font-semibold",
                      MEMBER_STATUS_CLASSNAMES[displayStatus],
                    )}
                  >
                    {MEMBER_STATUS_LABELS[displayStatus]}
                  </span>
                  {roleLabel && <StatusPill tone="info">{roleLabel}</StatusPill>}
                </div>
                <p className="flex items-center gap-3 text-body-sm text-foreground-secondary">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="size-3.5" /> {member.email}
                  </span>
                  {member.phone_number && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="size-3.5" /> {member.phone_number}
                    </span>
                  )}
                </p>
                <p className="text-caption text-foreground-muted">
                  Membre depuis {formatDate(member.created_at)} · Dernière
                  connexion {formatRelativeTime(member.last_login_at)}
                </p>
                {displayStatus === "suspended" && member.suspension_reason && (
                  <p className="mt-1 rounded-lg bg-red-50 px-3 py-1.5 text-caption text-error">
                    Suspendu : {member.suspension_reason}
                    {member.suspension_ends_at
                      ? ` (jusqu'au ${formatDate(member.suspension_ends_at)})`
                      : " (durée indéfinie)"}
                  </p>
                )}
              </div>
            </div>
          </div>
        </Card>

        <Card elevation="flat" padding="md">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-h4 text-foreground">Sessions</h3>
            {canManage && hasActiveSessions && (
              <Button variant="secondary" size="sm" onClick={handleRevokeAllSessions}>
                <LogOut className="size-4" />
                Déconnecter toutes les sessions
              </Button>
            )}
          </div>

          {isLoadingSessions ? (
            <div className="flex justify-center py-5 md:py-8">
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
              onRevoke={handleRevokeSession}
              pagination="infinite"
              hasNextPage={hasNextPage}
              isFetchingNextPage={isFetchingNextPage}
              onLoadMore={fetchNextPage}
              totalCount={totalSessions}
            />
          )}
        </Card>

        <Card elevation="flat" padding="md">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-h4 text-foreground">Activité récente</h3>
            <button
              type="button"
              onClick={() => navigate("/backoffice/team/activity-report")}
              className="text-button text-primary hover:underline"
            >
              Voir tout le journal
            </button>
          </div>

          {isLoadingActivity ? (
            <div className="flex justify-center py-5 md:py-8">
              <Spinner />
            </div>
          ) : activityEntries.length === 0 ? (
            <EmptyState
              icon={<ScrollText className="h-8 w-8 text-primary" />}
              title="Aucune activité récente"
              description="Les actions effectuées par ce membre apparaîtront ici."
            />
          ) : (
            <ActivityLogTable entries={activityEntries} />
          )}
        </Card>
      </div>
    </>
  );
}

/** Gated on users:read — the same resource this page already checks
 * for its own actions. The sidebar hides the section without it, but the
 * route stayed reachable by URL. */
export default function MemberDetailsPage() {
  return (
    <RequirePermission action="read" resource="users">
      <MemberDetailsPageContent />
    </RequirePermission>
  );
}
