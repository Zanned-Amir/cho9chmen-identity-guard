import { z } from "zod";

/**
 * Zod primitives that mirror the backend's class-validator rules.
 *
 * The two validation layers answer different questions. The backend's is
 * the one that matters — it is the only one an attacker cannot skip. The
 * frontend's exists so a user finds out about a bad value while their
 * cursor is still in the field, instead of after a round trip that comes
 * back as a generic 400.
 *
 * They only help if they agree. When they drift, the form accepts
 * something the API rejects (a confusing failure on submit) or refuses
 * something the API would have taken (a field the user cannot fill in,
 * with no way to tell it is the client lying).
 *
 * So every constraint here names the decorator it mirrors. If you change
 * a DTO, change the primitive with the same name — and if a rule has no
 * primitive yet, add it here rather than inline in one form, or the next
 * form will invent a slightly different version of it.
 *
 * Messages are French because they are read by users; the API's own
 * messages are English and are not surfaced directly.
 */

/** The @MaxLength values actually in use across the DTOs. Named so a
 * form says what kind of field it is rather than repeating a number. */
export const MAX_LENGTH = {
  /** @MaxLength(60) — short labels: badge text, slot names. */
  label: 60,
  /** @MaxLength(80) — codes and references. */
  code: 80,
  /** @MaxLength(100) — most names. */
  name: 100,
  /** @MaxLength(150) — long names, titles, subjects. */
  title: 150,
  /** @MaxLength(255) — the default varchar: emails, URLs, slugs. */
  text: 255,
  /** @MaxLength(1000) — descriptions and free text. */
  description: 1000,
} as const;

/**
 * A required text field.
 *
 * Trims before checking, which `@IsNotEmpty()` does not — but the value
 * reaching the API is trimmed too, so a field holding only spaces would
 * be rejected there anyway. Catching it here just says so sooner.
 */
export function requiredText(max: number = MAX_LENGTH.name, label = "Ce champ") {
  return z
    .string()
    .trim()
    .min(1, `${label} est obligatoire.`)
    .max(max, `Maximum ${max} caractères.`);
}

/** An optional text field. Empty string becomes undefined, so a blank
 * input is omitted from the payload rather than sent as "". */
export function optionalText(max: number = MAX_LENGTH.name) {
  return z
    .string()
    .trim()
    .max(max, `Maximum ${max} caractères.`)
    .optional()
    .transform((value) => (value === "" ? undefined : value));
}

/** Mirrors @IsEmail() + @MaxLength(255). */
export const email = z
  .string()
  .trim()
  .min(1, "L'adresse e-mail est obligatoire.")
  .max(MAX_LENGTH.text, `Maximum ${MAX_LENGTH.text} caractères.`)
  .email("Adresse e-mail invalide.");

/**
 * Mirrors @IsPhoneNumber('TN').
 *
 * Deliberately looser than libphonenumber: this accepts the shapes a
 * Tunisian number is written in (+216 XX XXX XXX, 8 local digits) and
 * lets the backend make the final call. A client-side rule stricter than
 * the server's is the worse failure — it blocks a number the API would
 * have accepted, and the user has no way to know the browser is the one
 * refusing.
 */
export const phoneTN = z
  .string()
  .trim()
  .regex(/^(?:\+216)?[\s.-]?\d{2}[\s.-]?\d{3}[\s.-]?\d{3}$/, "Numéro de téléphone invalide.");

/**
 * The canonical form PhoneInput stores: the +216 prefix and exactly
 * eight local digits, which is the whole of the Tunisian plan.
 *
 * The storefront forms used to accept `+` followed by 8 to 15 digits,
 * which let a nine-digit number through to @IsPhoneNumber('TN') and
 * came back as a 400 only after the order had been submitted. The
 * length is the part worth checking here; which prefixes are really
 * allocated is left to the API, so the browser can never refuse a
 * number the server would have taken.
 */
export const PHONE_TN_PATTERN = /^\+216\d{8}$/;

/** The local half, for an input that shows the +216 separately. */
export const PHONE_TN_LOCAL_DIGITS = 8;

export const PHONE_TN_MESSAGE =
  "Numéro tunisien à 8 chiffres, ex. 25 123 456";

/**
 * Mirrors the slug DTOs: @IsNotEmpty() @MaxLength(n) @Matches(...).
 *
 * The max differs per entity — brands cap at 120, most others at 255 —
 * so it is a parameter rather than a constant. The pattern is the same
 * everywhere and is copied verbatim from the DTOs.
 */
export function slug(max: number = MAX_LENGTH.text) {
  return z
    .string()
    .trim()
    .min(1, "Le slug est obligatoire.")
    .max(max, `Maximum ${max} caractères.`)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Minuscules, chiffres et tirets uniquement, sans tiret au début ni à la fin.",
    );
}

/**
 * A number typed into an `<input type="number">`.
 *
 * Inputs give strings, and `Number("")` is 0 — which is why this coerces
 * explicitly rather than relying on valueAsNumber: a blank required
 * field would otherwise pass as a legitimate zero.
 */
function numberFromInput(message = "Valeur invalide.") {
  return z.preprocess((value) => {
    if (value === "" || value === null || value === undefined) return undefined;
    const parsed = typeof value === "string" ? Number(value) : value;
    return Number.isNaN(parsed) ? undefined : parsed;
  }, z.number({ message }));
}

/** Mirrors @IsNumber() @Min(0) — money and quantities. */
export function positiveAmount(label = "Ce champ") {
  return numberFromInput(`${label} doit être un nombre.`).refine(
    (value) => value >= 0,
    `${label} ne peut pas être négatif.`,
  );
}

/** Mirrors @IsNumber() @IsPositive() — strictly greater than zero. */
export function strictlyPositive(label = "Ce champ") {
  return numberFromInput(`${label} doit être un nombre.`).refine(
    (value) => value > 0,
    `${label} doit être supérieur à zéro.`,
  );
}

/** Same, but blank is allowed and becomes undefined. */
export function optionalPositive() {
  return z.preprocess((value) => {
    if (value === "" || value === null || value === undefined) return undefined;
    const parsed = typeof value === "string" ? Number(value) : value;
    return Number.isNaN(parsed) ? undefined : parsed;
  }, z.number().positive("Doit être supérieur à zéro.").optional());
}

/** Mirrors @IsInt() @Min(0). */
export function nonNegativeInt(label = "Ce champ") {
  return numberFromInput(`${label} doit être un nombre entier.`)
    .refine(Number.isInteger, `${label} doit être un nombre entier.`)
    .refine((value) => value >= 0, `${label} ne peut pas être négatif.`);
}

/** Mirrors @Min(0) @Max(100) on percentage fields. */
export function percentage(label = "Ce champ") {
  return numberFromInput(`${label} doit être un nombre.`)
    .refine((value) => value >= 0, `${label} ne peut pas être négatif.`)
    .refine((value) => value <= 100, `${label} ne peut pas dépasser 100 %.`);
}

/**
 * Mirrors the backend's password policy.
 *
 * Only the minimum length is enforced here. The full policy
 * (BACKOFFICE_PASSWORD_POLICIES) is configurable per store and read from
 * the database, so the browser cannot know which one applies without
 * asking — and guessing the strictest would refuse passwords the API
 * accepts. Length is the one rule every policy shares.
 */
export const password = z
  .string()
  .min(8, "Minimum 8 caractères.")
  .max(MAX_LENGTH.text, `Maximum ${MAX_LENGTH.text} caractères.`);

/**
 * Cross-field rule: two password inputs must match.
 *
 * A helper rather than a `.refine` copied into each form, because the
 * `path` matters — without it the error attaches to the object and no
 * field shows it, which reads as the form silently refusing to submit.
 */
export function passwordsMatch(
  passwordKey: string,
  confirmKey: string,
): [
  (data: Record<string, unknown>) => boolean,
  { message: string; path: [string] },
] {
  return [
    (data) => data[passwordKey] === data[confirmKey],
    {
      message: "Les mots de passe ne correspondent pas.",
      path: [confirmKey],
    },
  ];
}
