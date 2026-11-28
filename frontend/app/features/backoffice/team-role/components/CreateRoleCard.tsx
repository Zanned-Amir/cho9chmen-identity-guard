import { Link } from "react-router";

/**
 * Dashed "+" tile that closes out the roles grid — the create-role entry
 * point lives inline in the grid itself (see Figma "Rôles & permissions"),
 * not as a separate header button.
 */
export function CreateRoleCard() {
  return (
    <Link
      to="/backoffice/team/roles/new"
      className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-border-strong p-6 text-center transition-colors hover:border-accent hover:bg-background-subtle"
    >
      <span className="text-display leading-none text-accent">+</span>
      <span className="text-button text-accent">Créer un rôle</span>
      <span className="text-caption text-foreground-muted">
        Définissez un ensemble de permissions sur mesure.
      </span>
    </Link>
  );
}
