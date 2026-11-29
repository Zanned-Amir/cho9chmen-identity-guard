import { useEffect, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, IconButton, Input, Spinner } from "@/components/ui";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { FormField } from "@/features/backoffice/components/FormField";
import { PricingEstimator } from "@/features/pricing/components/PricingEstimator";
import {
  type CompanyPricing,
  type CompanyPricingPayload,
  formatDt,
  useCompanyPricing,
  useUpdateCompanyPricing,
} from "@/features/pricing/pricing";
import { toastApiError } from "@/lib/api-error";

const pct = z.coerce.number().min(0, "0 minimum").max(90, "90 % maximum");

const schema = z
  .object({
    free_seats: z.coerce.number().int().min(0),
    min_seats: z.coerce.number().int().min(1, "1 minimum"),
    seat_step: z.coerce.number().int().min(1, "1 minimum").max(1000),
    tiers: z
      .array(
        z.object({
          min_seats: z.coerce.number().int().min(1, "1 minimum"),
          price: z.coerce.number().min(0, "0 minimum").max(10_000),
        }),
      )
      .min(1, "Au moins une tranche payante"),
    quote_from_seats: z.coerce.number().int().min(1),
    annual_discount_pct: pct,
    own_ai_key_discount_pct: pct,
    nonprofit_discount_pct: pct,
    vat_pct: z.coerce.number().min(0).max(50),
    trial_days: z.coerce.number().int().min(0).max(365),
  })
  .superRefine((v, ctx) => {
    const starts = v.tiers.map((t) => t.min_seats);
    if (new Set(starts).size !== starts.length)
      ctx.addIssue({ code: "custom", path: ["tiers"], message: "Deux tranches commencent au même nombre d'employés." });
    if (v.free_seats >= v.min_seats)
      ctx.addIssue({ code: "custom", path: ["free_seats"], message: "Doit rester sous l'abonnement minimum." });
    if (Math.min(...starts) > v.min_seats)
      ctx.addIssue({ code: "custom", path: ["tiers"], message: "La première tranche doit commencer au plus à l'abonnement minimum." });
    if (v.min_seats % v.seat_step !== 0 || starts.some((s) => s % v.seat_step !== 0))
      ctx.addIssue({ code: "custom", path: ["tiers"], message: "Le minimum et les tranches doivent être des multiples du paquet." });
  });

type Values = z.output<typeof schema>;

const toValues = (p: CompanyPricing): Values => ({
  free_seats: p.free_seats,
  min_seats: p.min_seats,
  seat_step: p.seat_step,
  tiers: [...p.tiers].sort((a, b) => a.min_seats - b.min_seats),
  quote_from_seats: p.quote_from_seats,
  annual_discount_pct: p.annual_discount_pct,
  own_ai_key_discount_pct: p.own_ai_key_discount_pct,
  nonprofit_discount_pct: p.nonprofit_discount_pct,
  vat_pct: p.vat_pct,
  trial_days: p.trial_days,
});

/** Our cost per employee per month, from assumptions the team types in (never saved, never shown publicly). */
function CostHelper({ tiers }: { tiers: { min_seats: number; price: number }[] }) {
  const [checks, setChecks] = useState(40);
  const [aiShare, setAiShare] = useState(25);
  const [aiCost, setAiCost] = useState(0.002);
  const [infra, setInfra] = useState(0.15);
  const costPerSeat = checks * (aiShare / 100) * aiCost + infra;

  return (
    <SectionCard
      title="Coût de revient (aide au calcul)"
      description="Hypothèses internes, non enregistrées. Le coût IA dépend du modèle et du nombre de pages inconnues : remplacez ces valeurs par celles de la console Anthropic dès que vous les avez."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FormField label="Pages sensibles vérifiées / employé / mois">
          <Input type="number" min={0} value={checks} onChange={(e) => setChecks(Number(e.target.value) || 0)} />
        </FormField>
        <FormField label="Part envoyée à l'IA (%)">
          <Input type="number" min={0} max={100} value={aiShare} onChange={(e) => setAiShare(Number(e.target.value) || 0)} />
        </FormField>
        <FormField label="Coût IA par analyse (DT)">
          <Input type="number" min={0} step="0.0001" value={aiCost} onChange={(e) => setAiCost(Number(e.target.value) || 0)} />
        </FormField>
        <FormField label="Hébergement + support / employé (DT)">
          <Input type="number" min={0} step="0.01" value={infra} onChange={(e) => setInfra(Number(e.target.value) || 0)} />
        </FormField>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-body-sm">
          <thead>
            <tr className="text-left text-foreground-secondary">
              <th className="py-2 pe-4 font-semibold">Tranche</th>
              <th className="py-2 pe-4 font-semibold">Prix / employé</th>
              <th className="py-2 pe-4 font-semibold">Coût estimé / employé</th>
              <th className="py-2 font-semibold">Marge estimée</th>
            </tr>
          </thead>
          <tbody>
            {[...tiers]
              .sort((a, b) => a.min_seats - b.min_seats)
              .map((tier) => {
                const margin = tier.price > 0 ? ((tier.price - costPerSeat) / tier.price) * 100 : 0;
                return (
                  <tr key={tier.min_seats} className="border-t border-border-subtle">
                    <td className="py-2 pe-4">dès {tier.min_seats.toLocaleString("fr-FR")}</td>
                    <td className="py-2 pe-4">{formatDt(Number(tier.price) || 0)}</td>
                    <td className="py-2 pe-4">{costPerSeat.toLocaleString("fr-FR", { maximumFractionDigits: 3 })} DT</td>
                    <td className={`py-2 font-semibold ${margin < 50 ? "text-error" : "text-success"}`}>{Math.round(margin)} %</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

/**
 * Company pricing, edited here and shown live on the public site (tiers, discounts, estimator).
 * The whole company pays the price of its bracket.
 */
export default function PricingPage() {
  const canEdit = useAppAbility().can("update", "security");
  const { data: pricing, isLoading } = useCompanyPricing();
  const update = useUpdateCompanyPricing();

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<z.input<typeof schema>, unknown, Values>({ resolver: zodResolver(schema) });
  const { fields, append, remove } = useFieldArray({ control, name: "tiers" });
  const watched = useWatch({ control });

  useEffect(() => {
    if (pricing) reset(toValues(pricing));
  }, [pricing, reset]);

  const onSubmit = async (values: Values) => {
    try {
      const saved = await update.mutateAsync(values satisfies CompanyPricingPayload);
      reset(toValues(saved));
      toast.success("Tarifs mis à jour sur le site");
    } catch (error) {
      toastApiError(error, "Impossible d'enregistrer les tarifs.");
    }
  };

  // The preview follows unsaved edits, so the team sees the estimator before publishing.
  const preview: CompanyPricing | null = pricing
    ? {
        ...pricing,
        free_seats: Number(watched.free_seats ?? pricing.free_seats) || 0,
        min_seats: Number(watched.min_seats ?? pricing.min_seats) || 1,
        seat_step: Number(watched.seat_step ?? pricing.seat_step) || 1,
        tiers: (watched.tiers ?? pricing.tiers)
          .map((t) => ({ min_seats: Number(t?.min_seats) || 1, price: Number(t?.price) || 0 }))
          .sort((a, b) => a.min_seats - b.min_seats),
        quote_from_seats: Number(watched.quote_from_seats ?? pricing.quote_from_seats) || 1,
        annual_discount_pct: Number(watched.annual_discount_pct ?? pricing.annual_discount_pct) || 0,
        own_ai_key_discount_pct: Number(watched.own_ai_key_discount_pct ?? pricing.own_ai_key_discount_pct) || 0,
        nonprofit_discount_pct: Number(watched.nonprofit_discount_pct ?? pricing.nonprofit_discount_pct) || 0,
        vat_pct: Number(watched.vat_pct ?? pricing.vat_pct) || 0,
        trial_days: Number(watched.trial_days ?? pricing.trial_days) || 0,
      }
    : null;

  return (
    <RequirePermission action="read" resource="security">
      <AdminPageHeader
        breadcrumbs={[{ label: "Tableau de bord", to: "/backoffice/overview/dashboard" }, { label: "Tarifs entreprise" }]}
        title="Tarifs entreprise"
        subtitle="Prix par employé et par mois selon la taille de l'entreprise, réductions et TVA. Publiés immédiatement sur le site et dans l'estimateur."
      />

      {isLoading || !pricing || !preview ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : (
        <div className="flex flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
          <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-4xl flex-col gap-6">
            <fieldset disabled={!canEdit} className="flex flex-col gap-6">
              <SectionCard
                title="Tranches de prix"
                description="Chaque tranche commence à un nombre d'employés. Toute l'entreprise paie le prix de sa tranche (HT, en DT)."
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <FormField label="Abonnement minimum (employés)" helperText="Une entreprise paie au moins ce nombre." error={errors.min_seats?.message}>
                    <Input type="number" min={1} {...register("min_seats")} />
                  </FormField>
                  <FormField label="Paquet (employés)" helperText="On ajoute des employés par paquets : 50, 60, 70…" error={errors.seat_step?.message}>
                    <Input type="number" min={1} {...register("seat_step")} />
                  </FormField>
                  <FormField label="Gratuit jusqu'à (employés)" helperText="0 = pas d'offre gratuite entreprise." error={errors.free_seats?.message}>
                    <Input type="number" min={0} {...register("free_seats")} />
                  </FormField>
                </div>
                <div className="flex flex-col gap-3">
                  {fields.map((field, index) => (
                    <div key={field.id} className="flex flex-wrap items-end gap-3">
                      <FormField label={`Tranche ${index + 1} : dès (employés)`} error={errors.tiers?.[index]?.min_seats?.message}>
                        <Input type="number" min={1} {...register(`tiers.${index}.min_seats`)} className="w-40" />
                      </FormField>
                      <FormField label="Prix / employé / mois (DT)" error={errors.tiers?.[index]?.price?.message}>
                        <Input type="number" min={0} step="0.1" {...register(`tiers.${index}.price`)} className="w-40" />
                      </FormField>
                      <IconButton
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label="Retirer la tranche"
                        disabled={fields.length <= 1}
                        onClick={() => remove(index)}
                      >
                        <Trash2 className="size-4 text-error" />
                      </IconButton>
                    </div>
                  ))}
                  {errors.tiers?.message && <p className="text-body-sm text-error">{errors.tiers.message}</p>}
                  {errors.tiers?.root?.message && <p className="text-body-sm text-error">{errors.tiers.root.message}</p>}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="self-start"
                    disabled={fields.length >= 10}
                    onClick={() => {
                      const last = preview.tiers[preview.tiers.length - 1];
                      const pack = preview.seat_step || 10;
                      append({
                        min_seats: Math.ceil(((last?.min_seats ?? 50) * 2) / pack) * pack,
                        price: Math.max(0, (last?.price ?? 5) - 0.5),
                      });
                    }}
                  >
                    <Plus className="size-4" />
                    Ajouter une tranche
                  </Button>
                </div>
                <FormField label="Sur devis au-delà de (employés)" error={errors.quote_from_seats?.message}>
                  <Input type="number" min={1} {...register("quote_from_seats")} className="max-w-40" />
                </FormField>
              </SectionCard>

              <SectionCard title="Réductions, TVA et essai" description="Les réductions se cumulent : chacune s'applique au montant restant.">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <FormField label="Paiement annuel (%)" error={errors.annual_discount_pct?.message}>
                    <Input type="number" step="0.5" {...register("annual_discount_pct")} />
                  </FormField>
                  <FormField label="Propre clé IA (%)" error={errors.own_ai_key_discount_pct?.message}>
                    <Input type="number" step="0.5" {...register("own_ai_key_discount_pct")} />
                  </FormField>
                  <FormField label="Écoles, associations, secteur public (%)" error={errors.nonprofit_discount_pct?.message}>
                    <Input type="number" step="0.5" {...register("nonprofit_discount_pct")} />
                  </FormField>
                  <FormField label="TVA (%)" error={errors.vat_pct?.message}>
                    <Input type="number" step="0.5" {...register("vat_pct")} />
                  </FormField>
                  <FormField label="Essai gratuit (jours)" error={errors.trial_days?.message}>
                    <Input type="number" {...register("trial_days")} />
                  </FormField>
                </div>
              </SectionCard>
            </fieldset>

            {canEdit && (
              <div className="flex items-center justify-end gap-3">
                {isDirty && <span className="text-body-sm text-foreground-secondary">Modifications non publiées</span>}
                <Button type="submit" disabled={!isDirty || isSubmitting}>
                  Publier les tarifs
                </Button>
              </div>
            )}
          </form>

          <div className="flex max-w-5xl flex-col gap-3">
            <h2 className="text-h4 text-primary">Aperçu de l'estimateur public</h2>
            <PricingEstimator pricing={preview} />
          </div>

          <div className="max-w-4xl">
            <CostHelper tiers={preview.tiers} />
          </div>
        </div>
      )}
    </RequirePermission>
  );
}
