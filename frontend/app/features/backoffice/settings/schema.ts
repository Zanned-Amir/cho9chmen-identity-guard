import { z } from "zod";


import {
  MAX_LENGTH,
  nonNegativeInt,
  optionalText,
  password,
  passwordsMatch,
  percentage,
  positiveAmount,
  requiredText,
} from "@/lib/validation";

/**
 * Form schemas for the settings modals, mirroring their DTOs.
 *
 * These forms keep numbers as strings, because that is what an
 * `<input type="number">` gives back and the modals convert on submit.
 * The numeric primitives coerce, so the schema validates the real value
 * rather than the text — which matters because `Number("")` is 0 and a
 * blank required amount would otherwise read as a legitimate zero.
 */

/** CreateTaxRuleDto — rate @IsNumber @Min(0), a percentage in practice. */
export const taxRuleSchema = z.object({
  label: requiredText(MAX_LENGTH.name, "Le libellé"),
  region: optionalText(MAX_LENGTH.name),
  category_id: z.string(),
  // Spelled out rather than derived: TaxRuleType is a bare union in
  // features/tax-rules/api.ts with no runtime constant to map from.
  // Mirrors the DTO's @IsIn(Object.values(TAX_RULE_TYPES)).
  type: z.enum(["percentage", "fixed", "exempt"]),
  rate: percentage("Le taux"),
  is_active: z.boolean(),
});

export type TaxRuleFormValues = z.input<typeof taxRuleSchema>;

/**
 * CreateShippingZoneDto — fee @Min(0), the day counts @IsInt @Min(0).
 *
 * The max-days rule is cross-field and has no DTO equivalent; it is
 * added because a zone promising 5–2 days is nonsense the API would
 * happily store.
 */
export const shippingZoneSchema = z
  .object({
    name: requiredText(MAX_LENGTH.name, "Le nom"),
    fee: positiveAmount("Les frais"),
    estimated_delivery_min_days: nonNegativeInt("Le délai minimum"),
    estimated_delivery_max_days: nonNegativeInt("Le délai maximum"),
    free_shipping_enabled: z.boolean(),
    free_shipping_above: z.string(),
    is_active: z.boolean(),
  })
  .refine(
    (data) =>
      Number(data.estimated_delivery_max_days) >=
      Number(data.estimated_delivery_min_days),
    {
      message: "Le délai maximum doit être supérieur ou égal au minimum.",
      path: ["estimated_delivery_max_days"],
    },
  );

export type ShippingZoneFormValues = z.input<typeof shippingZoneSchema>;

/** Extra payment fee — percentage and fixed share one `value` field, so
 * the cap depends on the type. */
export const extraFeeSchema = z
  .object({
    name: requiredText(MAX_LENGTH.name, "Le nom"),
    label: requiredText(MAX_LENGTH.name, "Le libellé"),
    type: z.enum(["percentage", "fixed"]),
    value: positiveAmount("Le montant"),
    applies_to: z.enum(["card", "cod", "pay_at_store", "all"]),
    is_active: z.boolean(),
  })
  .refine(
    (data) => data.type !== "percentage" || Number(data.value) <= 100,
    {
      message: "Un pourcentage ne peut pas dépasser 100 %.",
      path: ["value"],
    },
  );

export type ExtraFeeFormValues = z.input<typeof extraFeeSchema>;

/**
 * ChangePasswordDto — both fields are @IsPasswordPolicy().
 *
 * Only the shared minimum length is checked here; the configured policy
 * lives in the database and the API has the last word. The confirmation
 * field has no DTO counterpart — it exists purely so a typo is caught
 * before the request.
 */
export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Le mot de passe actuel est obligatoire."),
    new_password: password,
    confirm_password: z.string().min(1, "Confirmez le nouveau mot de passe."),
  })
  .refine(...passwordsMatch("new_password", "confirm_password"))
  .refine((data) => data.new_password !== data.current_password, {
    message: "Le nouveau mot de passe doit être différent de l'actuel.",
    path: ["new_password"],
  });

export type ChangePasswordFormValues = z.input<typeof changePasswordSchema>;
