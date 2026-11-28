import type { ReactNode } from "react";

/** A bare "—" for a missing value reads as broken/unfinished, not "empty on
 * purpose" — same reasoning as every EmptyState block elsewhere in the app.
 * Muted + italic keeps it visually distinct from a real value without
 * needing a whole EmptyState for a single field or table cell.
 *
 * Originally local to ProductDetailsPage ("Aucune référence", "Aucune
 * marque"…) — promoted here so every other admin page's empty
 * fields/cells (Catégorie parente, Retiré le…) read the same way instead
 * of falling back to a plain "—". */
export function EmptyValue({ children }: { children: ReactNode }) {
  return <span className="italic text-foreground-muted">{children}</span>;
}
