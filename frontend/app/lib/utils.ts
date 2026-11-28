import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Reference data (e.g. governorate names from the seed) comes back in ALL
 * CAPS ("BEN AROUS") — this renders it "Ben Arous" for display, without
 * touching the underlying value used for matching/lookups. */
export function toTitleCase(value: string): string {
  return value
    .toLowerCase()
    .split(" ")
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");
}

/** Derives a lowercase_with_underscores identifier from a display label —
 * e.g. "Timbre Fiscal" → "timbre_fiscal". Strips accents (via Unicode
 * combining-mark range ̀-ͯ) so "Frais à la livraison" still
 * produces a clean slug. Used to auto-fill slug-style fields
 * (ExtraFeeModal's "Identifiant") from their label as the admin types,
 * until they edit the slug directly. */
export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Same idea as `slugify`, but hyphen-separated — matches the "slug" URL
 * format the backend actually validates for categories/brands
 * (`/^[a-z0-9]+(?:-[a-z0-9]+)*$/`). Used to auto-fill the "Slug (URL)"
 * field from the name as the admin types, until they edit it directly. */
export function slugifyUrl(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * A non-breaking space, for the gap between an amount and its currency.
 *
 * Built from its code point rather than typed into a string, because as a
 * literal it is an invisible byte that reads as an ordinary space in
 * every editor and diff — and ESLint rejects it as irregular whitespace.
 *
 * It matters because fr-FR already separates thousands with U+202F, which
 * never breaks. The only place a price could split was the plain space
 * before "DT", and it did: "173 398,000" on one line, "DT" alone on the
 * next, in every narrow column in the app.
 */
export const NBSP = String.fromCharCode(0xa0);

/**
 * Lowercases, strips accents, and flattens every separator to a single
 * space, so "Gamme Céramique", "GAMME_CERAMIQUE" and "gamme-ceramique" all
 * come out as "gamme ceramique".
 */
export function normalizeForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Local (in-memory) search used by the list screens that filter rows they
 * already hold, rather than re-querying the API.
 *
 * Every word of the query must appear somewhere in the haystack, in any
 * order and across any of the fields passed in. Typing the words the way a
 * human reads them ("gamme ceramique") therefore matches a name written
 * "Gamme Céramique" and a code written "gamme-ceramique", neither of which a
 * plain `includes` on the raw strings could find.
 */
export function matchesSearch(
  query: string,
  ...fields: (string | null | undefined)[]
): boolean {
  const terms = normalizeForSearch(query).split(" ").filter(Boolean);
  if (terms.length === 0) return true;

  const haystack = fields
    .filter((field): field is string => Boolean(field))
    .map(normalizeForSearch)
    .join(" ");

  return terms.every((term) => haystack.includes(term));
}
