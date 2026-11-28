import { z } from "zod";

import { MAX_LENGTH } from "@/lib/validation";

/**
 * Schemas for the settings pages.
 *
 * These forms are mostly toggles and selects, which cannot produce an
 * invalid value — a checkbox is always a boolean. What can fail is the
 * handful of free-text and numeric fields: a negative fee, a maximum
 * below its minimum, a tax rate over 100%.
 *
 * Numbers are held as strings (the inputs' native type, converted on
 * submit), so the rules parse rather than coerce — keeping Zod's input
 * and output types identical, which react-hook-form requires.
 */

/** A numeric text input. Blank is allowed unless `required`, because
 * most of these settings mean "no limit" when empty. */
function numeric(
  label: string,
  { required = false, min = 0, max }: { required?: boolean; min?: number; max?: number } = {},
) {
  return z.string().superRefine((raw, ctx) => {
    const trimmed = raw.trim();
    if (trimmed === "") {
      if (required) {
        ctx.addIssue({ code: "custom", message: `${label} est obligatoire.` });
      }
      return;
    }
    const parsed = Number(trimmed);
    if (Number.isNaN(parsed)) {
      ctx.addIssue({ code: "custom", message: `${label} doit être un nombre.` });
      return;
    }
    if (parsed < min) {
      ctx.addIssue({
        code: "custom",
        message:
          min === 0
            ? `${label} ne peut pas être négatif.`
            : `${label} doit être au moins ${min}.`,
      });
    }
    if (max !== undefined && parsed > max) {
      ctx.addIssue({ code: "custom", message: `${label} ne peut pas dépasser ${max}.` });
    }
  });
}

/** Delivery → default shipping fee. Both @Min(0) on the config DTO. */
export const defaultShippingFeeSchema = z.object({
  shipping_fee: numeric("Les frais de livraison", { required: true }),
  free_shipping_above: numeric("Le seuil de livraison gratuite"),
});

/**
 * Delivery → defaults.
 *
 * No min/max pair here — the form carries a single maximum plus a
 * window value and its unit, so there is nothing to compare. The rules
 * are just "a number, not negative".
 */
export const deliveryDefaultsSchema = z.object({
  maximum_delivery_days: numeric("Le délai maximum"),
  delivery_window_value: numeric("La fenêtre de livraison"),
  delivery_window_unit: z.enum(["days", "hours"]),
});

/** General → order limits. Same max-below-min trap on the amounts. */
export const orderLimitsSchema = z
  .object({
    maximum_items_per_order: numeric("Le nombre maximum d'articles", { min: 1 }),
    minimum_order_amount: numeric("Le montant minimum"),
    maximum_order_amount: numeric("Le montant maximum"),
  })
  .refine(
    (data) =>
      !data.minimum_order_amount ||
      !data.maximum_order_amount ||
      Number(data.maximum_order_amount) >= Number(data.minimum_order_amount),
    {
      message: "Le montant maximum doit être supérieur ou égal au minimum.",
      path: ["maximum_order_amount"],
    },
  );

/** General → coupon and gift-card accumulation. */
export const accumulationSchema = z.object({
  accept_coupon_codes: z.boolean(),
  accept_gift_cards: z.boolean(),
  max_accumulated_coupons: numeric("Le nombre de codes cumulables", { min: 1 }),
  max_accumulated_gift_cards: numeric("Le nombre de cartes cumulables", { min: 1 }),
});

/** Taxes → the default rate is a percentage. */
export const taxSettingsSchema = z.object({
  default_tax_rate: numeric("Le taux de TVA", { required: true, min: 0, max: 100 }),
  tax_inclusive_pricing: z.boolean(),
  show_tax_id_on_invoices: z.boolean(),
  tax_id: z.string().trim().max(MAX_LENGTH.code, `Maximum ${MAX_LENGTH.code} caractères.`),
});

/**
 * Developer → maintenance.
 *
 * The DTO is only @IsOptional() @IsString() with no cap, so this adds
 * one the API does not enforce. That is deliberate and in the safe
 * direction: the message renders on a public page, and the column is a
 * plain varchar — a novel pasted in here would be stored and displayed.
 */
export const maintenanceSchema = z.object({
  is_under_maintenance: z.boolean(),
  maintenance_message: z
    .string()
    .trim()
    .max(MAX_LENGTH.description, `Maximum ${MAX_LENGTH.description} caractères.`),
  maintenance_blocks_backoffice: z.boolean(),
});

/**
 * Developer → checkout. Same endpoint/DTO as maintenance (both are store-
 * availability switches), but its own schema/form/card — narrower in
 * scope: only checkout is refused, the rest of the storefront (and the
 * backoffice) stays exactly as it is.
 */
export const checkoutDisabledSchema = z.object({
  checkout_disabled: z.boolean(),
  checkout_disabled_message: z
    .string()
    .trim()
    .max(MAX_LENGTH.description, `Maximum ${MAX_LENGTH.description} caractères.`),
});

/** Same shape as checkoutDisabledSchema — the contact form is the other
 * switchable-off piece of the storefront, and its message is shown in
 * place of the form rather than in place of a button. */
export const contactFormDisabledSchema = z.object({
  contact_form_disabled: z.boolean(),
  contact_form_disabled_message: z
    .string()
    .trim()
    .max(MAX_LENGTH.description, `Maximum ${MAX_LENGTH.description} caractères.`),
});

/** Profile → the admin's own name. Same 100 cap as UpdateUserMeDto. */
export const adminProfileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Le nom est obligatoire.")
    .max(MAX_LENGTH.name, `Maximum ${MAX_LENGTH.name} caractères.`),
  notifications_enabled: z.boolean(),
});
