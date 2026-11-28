/**
 * Small "Vous" tag marking the row that belongs to the signed-in admin —
 * used next to a member's name in the Membres/Sessions tables so it's
 * obvious at a glance which row is "you" among a list of teammates.
 */
export function CurrentUserTag() {
  return (
    <span className="shrink-0 rounded-full bg-navy-50 px-2 py-0.5 text-caption font-medium text-navy-400">
      Vous
    </span>
  );
}
