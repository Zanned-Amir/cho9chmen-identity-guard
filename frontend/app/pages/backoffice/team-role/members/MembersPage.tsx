import { useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui";
import { FilterToolbar } from "@/components/ui/filter-tool-bar";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { EmptyState } from "@/components/common/EmptyState";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { TEAM_ROLE_SUBNAV } from "@/features/backoffice/team-role/navigation";
import { Spinner } from "@/components/ui/spinner";
import { Trash, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { toastApiError } from "@/lib/api-error";
import {
  useMembersInfinite,
  useSuspendMember,
  useUnsuspendMember,
  useResetMemberPassword,
  useRemoveMember,
  useAssignMemberRoles,
} from "@/features/backoffice/team-role/hooks";
import { MembersTable } from "@/features/backoffice/team-role/components/MembersTable";
import { SuspendUserModal } from "@/features/backoffice/components/SuspendUserModal";
import { ResetUserPasswordModal } from "@/features/backoffice/components/ResetUserPasswordModal";
import { ChangeMemberRoleModal } from "@/features/backoffice/components/ChangeMemberRoleModal";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { usePublicStoreConfig } from "@/features/config/hooks";
import { useModal } from "@/lib/context/ModalContext";
import type { Member, SuspendMemberPayload, ResetMemberPasswordPayload } from "@/features/backoffice/team-role/api";
import type { FilterGroup } from "@/features/backoffice/components/FilterPopover";
import { filterEq, filterIn } from "@/lib/nestPaginateFilters";

// Maps the UI's "Statut" chips to the backend's raw AccountStatusType
// (backend/src/modules/identity/users/types/users.types.ts) — "Invité"
// approximates to "inactive" (never-activated accounts) and "Désactivé"
// covers both deactivated and soft-deleted accounts (nestjs-paginate $in).
const MEMBER_STATUS_FILTER_GROUP: FilterGroup = {
  key: "status",
  label: "Statut",
  options: [
    { value: "all", label: "Tous" },
    { value: filterEq("active"), label: "Actif" },
    { value: filterEq("inactive"), label: "Invité" },
    { value: filterEq("suspended"), label: "Suspendu" },
    { value: filterIn(["deactivated", "soft_deleted"]), label: "Désactivé" },
  ],
};

export default function MembersPage() {
  const navigate = useNavigate();
  const { openModal, closeModal } = useModal();
  const ability = useAppAbility();
  const canManage = ability.can("update", "users");
  const canInvite = ability.can("create", "users");
  const canAssignRole = ability.can("assign_role", "users");
  const { data: publicConfig } = usePublicStoreConfig();

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useMembersInfinite({ search, limit: 20, filters });

  const suspendMember = useSuspendMember();
  const unsuspendMember = useUnsuspendMember();
  const resetMemberPassword = useResetMemberPassword();
  const removeMember = useRemoveMember();
  const assignMemberRoles = useAssignMemberRoles();

  const handleSuspend = (member: Member) => {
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

  const handleUnsuspend = async (member: Member) => {
    try {
      await unsuspendMember.mutateAsync(member.id);
      toast.success("Membre réactivé");
    } catch (error) {
      toastApiError(error, "Impossible de réactiver ce membre");
    }
  };

  const handleResetPassword = (member: Member) => {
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

  const handleChangeRole = (member: Member) => {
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

  const handleRemove = async (member: Member) => {
    try {
      await removeMember.mutateAsync(member.id);
      toast.success("Membre retiré");
    } catch (error) {
      toastApiError(error, "Impossible de retirer ce membre");
    }
  };

  const members = data?.pages.flatMap((page) => page.data) ?? [];
  const totalCount = data?.pages.at(-1)?.meta.totalItems;

  return (
    <RequirePermission action="read" resource="users">
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Équipe & rôles" },
          { label: "Membres" },
        ]}
        title="Équipe & rôles"
        subtitle="Gérez les membres de votre équipe."
        actions={
          (canManage || canInvite) && (
            <div className="flex items-center gap-3">
              {canManage && (
                <Button
                  variant="secondary"
                  onClick={() => navigate("/backoffice/team/members/corbeille")}
                >
                  <Trash className="size-4" />
                  Corbeille
                </Button>
              )}
              {canInvite && (
                <Button
                  variant="primary"
                  onClick={() => navigate("/backoffice/team/members/new")}
                >
                  + Inviter un membre
                </Button>
              )}
            </div>
          )
        }
      />

      <SubNav items={TEAM_ROLE_SUBNAV} />

      <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8">
        <FilterToolbar
          searchPlaceholder="Que recherchez-vous ?"
          onSearchChange={setSearch}
          filterGroups={[MEMBER_STATUS_FILTER_GROUP]}
          filterValues={filters}
          onApplyFilters={setFilters}
        />

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : isError ? (
          <p className="py-16 text-center text-body-sm text-error">
            Impossible de charger les membres de l'équipe.
          </p>
        ) : members.length === 0 ? (
          <EmptyState
            icon={<UsersRound className="h-8 w-8 text-primary" />}
            title="Aucun membre pour le moment"
            description="Invitez des membres pour qu'ils rejoignent votre équipe."
            action={
              canInvite
                ? {
                    label: "Inviter un membre",
                    onClick: () => navigate("/backoffice/team/members/new"),
                  }
                : undefined
            }
          />
        ) : (
          <MembersTable
            members={members}
            canManage={canManage}
            canAssignRole={canAssignRole}
            onView={(member) => navigate(`/backoffice/team/members/${member.id}`)}
            onSuspend={handleSuspend}
            onUnsuspend={handleUnsuspend}
            onResetPassword={handleResetPassword}
            onChangeRole={handleChangeRole}
            onRemove={handleRemove}
            pagination="pages"
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={fetchNextPage}
            totalCount={totalCount}
          />
        )}
      </div>
    </RequirePermission>
  );
}
