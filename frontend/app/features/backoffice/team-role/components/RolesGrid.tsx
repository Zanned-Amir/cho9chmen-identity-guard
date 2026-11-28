import { toast } from "sonner";
import { Spinner } from "@/components/ui";
import { useModal } from "@/lib/context/ModalContext";
import { useInfiniteScrollSentinel } from "@/lib/hooks/useInfiniteScrollSentinel";
import type { Role } from "../api";
import { useDeleteRole } from "../hooks";
import { RoleCard } from "./RoleCard";
import { CreateRoleCard } from "./CreateRoleCard";
import { DeleteRoleModal } from "./DeleteRoleModal";

interface RolesGridProps {
  roles: Role[];
  canManage: boolean;
  canCreate: boolean;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
}

export function RolesGrid({
  roles,
  canManage,
  canCreate,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: RolesGridProps) {
  const { openModal, closeModal } = useModal();
  const deleteRole = useDeleteRole();

  const sentinelRef = useInfiniteScrollSentinel({
    hasNextPage,
    isFetchingNextPage,
    onLoadMore,
  });

  const handleDelete = (role: Role) => {
    const otherRoles = roles.filter((r) => r.id !== role.id);
    openModal(
      <DeleteRoleModal
        role={role}
        otherRoles={otherRoles}
        onCancel={closeModal}
        onConfirm={async (replacementRoleId) => {
          try {
            await deleteRole.mutateAsync({
              id: role.id,
              replacement_role_id: replacementRoleId,
            });
            toast.success("Rôle supprimé");
            closeModal();
          } catch {
            toast.error("Impossible de supprimer ce rôle.");
          }
        }}
      />,
      { size: "sm", bare: true },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {roles.map((role) => (
          <RoleCard
            key={role.id}
            role={role}
            canManage={canManage}
            onDelete={handleDelete}
          />
        ))}
        {canCreate && <CreateRoleCard />}
      </div>

      <div ref={sentinelRef} aria-hidden="true" className="h-px" />

      {isFetchingNextPage && (
        <div className="flex justify-center py-4">
          <Spinner size="sm" />
        </div>
      )}
    </div>
  );
}
