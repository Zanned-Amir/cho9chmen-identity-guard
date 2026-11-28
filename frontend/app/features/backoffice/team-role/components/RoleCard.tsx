import { useNavigate } from "react-router";
import { StatusPill } from "@/components/ui";
import type { Role } from "../api";
import { summarizeRoleAccess } from "../utils";

interface RoleCardProps {
  role: Role;
  canManage: boolean;
  onDelete: (role: Role) => void;
}

export function RoleCard({ role, canManage, onDelete }: RoleCardProps) {
  const navigate = useNavigate();
  const memberCount = role.member_count ?? 0;

  const goToDetails = () => navigate(`/backoffice/team/roles/${role.id}`);

  const goToEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/backoffice/team/roles/${role.id}?edit=1`);
  };

  return (
    // The whole card opens the role's details — Modifier jumps straight
    // into edit mode on that same page (?edit=1), Supprimer opens the
    // delete confirmation. Both stop propagation so they don't also
    // trigger the card's own navigation.
    <div
      role="button"
      tabIndex={0}
      onClick={goToDetails}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          goToDetails();
        }
      }}
      className="flex w-full cursor-pointer flex-col gap-3.5 rounded-2xl border border-border bg-white p-6 text-left transition-colors hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="truncate text-h4 text-foreground">
          {role.label ?? role.name}
        </h3>
        <StatusPill tone="neutral" className="shrink-0">
          {memberCount} membre{memberCount !== 1 ? "s" : ""}
        </StatusPill>
      </div>

      <p className="line-clamp-2 text-body-sm text-foreground-secondary">
        {role.description || "Aucune description"}
      </p>

      <p className="truncate text-caption">
        <span className="text-foreground-muted">Accès : </span>
        <span className="text-primary">{summarizeRoleAccess(role.permissions)}</span>
      </p>

      <div className="h-px w-full bg-border" />

      <div className="flex items-center gap-4 text-button text-primary">
        <button
          type="button"
          onClick={goToEdit}
          className="cursor-pointer border-none bg-transparent p-0 text-button text-primary hover:text-primary-hover"
        >
          Modifier
        </button>
        {canManage && !role.is_system && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(role);
            }}
            className="cursor-pointer border-none bg-transparent p-0 text-button text-error hover:text-red-700"
          >
            Supprimer
          </button>
        )}
      </div>
    </div>
  );
}
