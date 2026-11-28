/** Durations offered when issuing or extending a key, mirroring
 * MAX_API_KEY_LIFETIME_DAYS on the server. No "never": a credential held
 * outside the company should come up for renewal, and an open-ended key
 * is the one nobody revisits. */
export const LIFETIME_OPTIONS = [
  { value: 30, label: "30 jours" },
  { value: 90, label: "3 mois" },
  { value: 180, label: "6 mois" },
  { value: 365, label: "1 an (maximum)" },
];

export const DEFAULT_LIFETIME_DAYS = 90;
