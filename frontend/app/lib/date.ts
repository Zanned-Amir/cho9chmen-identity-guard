/**
 * Today, as the `YYYY-MM-DD` an `<input type="date">` expects.
 *
 * Built from the local calendar fields rather than
 * `toISOString().slice(0, 10)`, which is the obvious version and is
 * wrong: toISOString converts to UTC first, so anywhere ahead of it —
 * Tunisia is UTC+1 — every moment between midnight and 01:00 reports
 * *yesterday*. A "defaults to today" field that shows yesterday for an
 * hour each night is worse than one with no default at all.
 */
export function todayIso(): string {
  return toDateInputValue(new Date());
}

/** Same conversion for an arbitrary date. */
export function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * "12 mars 2026 à 14:05" — a timestamp with the time of day, for the
 * places where the date alone is not enough to tell two records apart.
 *
 * Separate from the bare-date formatting scattered through the admin on
 * purpose: most listings genuinely only want the day, and putting a time
 * in every table cell is noise. This is for a detail page, where "created
 * on the 3rd" and "created on the 3rd at 09:12" are different amounts of
 * useful.
 *
 * `à` rather than a comma because that is how French writes it, and
 * Intl's own `dateStyle`/`timeStyle` pairing does not produce it.
 */
export function formatDateTime(value: string | number | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const day = date.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const time = date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return `${day} à ${time}`;
}
