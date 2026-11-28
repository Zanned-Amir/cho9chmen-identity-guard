import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, Select, Spinner, Toggle } from "@/components/ui";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { FormField } from "@/features/backoffice/components/FormField";
import { SettingRow } from "@/features/backoffice/components/SettingRow";
import type { GuardPolicy } from "@/features/shield/api";
import { ThresholdRange } from "@/features/shield/components/ThresholdRange";
import { useGuardPolicy, useUpdateGuardPolicy } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";

const policySchema = z
  .object({
    block_threshold: z.coerce.number().int().min(1).max(100),
    warn_threshold: z.coerce.number().int().min(1).max(100),
    ai_enabled: z.boolean(),
    ai_model: z.enum(["claude-opus-5-5", "claude-haiku-5-5"]),
    allow_override: z.boolean(),
  })
  .refine((v) => v.warn_threshold < v.block_threshold, {
    message: "Le seuil d'avertissement doit être inférieur au seuil de blocage.",
    path: ["warn_threshold"],
  });

type PolicyFormValues = z.infer<typeof policySchema>;

const toFormValues = (policy: GuardPolicy): PolicyFormValues => ({
  block_threshold: policy.block_threshold,
  warn_threshold: policy.warn_threshold,
  ai_enabled: policy.ai_enabled,
  ai_model: policy.ai_model,
  allow_override: policy.allow_override,
});

/** Platform-wide guard behaviour. Change it, then rerun the dev evaluation. */
export default function PolicyPage() {
  const canEdit = useAppAbility().can("update", "security");
  const { data: policy, isLoading } = useGuardPolicy();
  const updatePolicy = useUpdateGuardPolicy();

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<z.input<typeof policySchema>, unknown, PolicyFormValues>({ resolver: zodResolver(policySchema) });

  useEffect(() => {
    if (policy) reset(toFormValues(policy));
  }, [policy, reset]);

  const onSubmit = async (values: PolicyFormValues) => {
    try {
      const saved = await updatePolicy.mutateAsync(values);
      reset(toFormValues(saved));
      toast.success("Politique mise à jour");
    } catch (error) {
      toastApiError(error, "Impossible d'enregistrer la politique.");
    }
  };

  return (
    <RequirePermission action="read" resource="security">
      <AdminPageHeader
        breadcrumbs={[{ label: "Tableau de bord", to: "/backoffice/overview/dashboard" }, { label: "Politique du bouclier" }]}
        title="Politique du bouclier"
        subtitle="Quand bloquer, quand avertir, et quand demander à l'IA."
      />

      {isLoading || !policy ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-3xl flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
          <fieldset disabled={!canEdit} className="flex flex-col gap-6">
            <SectionCard title="Seuils de risque" description="Score de 0 à 100 calculé par les règles et l'IA.">
              <Controller
                control={control}
                name="warn_threshold"
                render={({ field: warnField }) => (
                  <Controller
                    control={control}
                    name="block_threshold"
                    render={({ field: blockField }) => (
                      <ThresholdRange
                        warn={Number(warnField.value)}
                        block={Number(blockField.value)}
                        disabled={!canEdit}
                        onChange={({ warn, block }) => {
                          warnField.onChange(warn);
                          blockField.onChange(block);
                        }}
                      />
                    )}
                  />
                )}
              />
              {(errors.warn_threshold || errors.block_threshold) && (
                <p className="mt-2 text-body-sm text-error">
                  {errors.warn_threshold?.message ?? errors.block_threshold?.message}
                </p>
              )}
            </SectionCard>

            <SectionCard title="Analyse par l'IA" description="Appelée uniquement pour les pages inconnues qui demandent un mot de passe, un code ou une carte.">
              <SettingRow title="IA activée" description="Sans IA, seules les règles décident ; une page inconnue reçoit un avertissement.">
                <Controller
                  control={control}
                  name="ai_enabled"
                  render={({ field }) => <Toggle pressed={!!field.value} onPressedChange={field.onChange} aria-label="IA activée" />}
                />
              </SettingRow>
              <FormField label="Modèle">
                <Controller
                  control={control}
                  name="ai_model"
                  render={({ field }) => (
                    <Select value={field.value} onChange={field.onChange}>
                      <option value="claude-opus-5-5">Claude Opus 5.5 (précision maximale)</option>
                      <option value="claude-haiku-5-5">Claude Haiku 5.5 (plus rapide, moins coûteux)</option>
                    </Select>
                  )}
                />
              </FormField>
            </SectionCard>

            <SectionCard title="Autonomie de l'utilisateur">
              <SettingRow title="Autoriser « Continuer quand même »" description="L'utilisateur peut passer un blocage après un avertissement clair.">
                <Controller
                  control={control}
                  name="allow_override"
                  render={({ field }) => <Toggle pressed={!!field.value} onPressedChange={field.onChange} aria-label="Continuer quand même" />}
                />
              </SettingRow>
            </SectionCard>
          </fieldset>

          {canEdit && (
            <div className="flex justify-end">
              <Button type="submit" disabled={!isDirty || isSubmitting}>
                Enregistrer
              </Button>
            </div>
          )}
        </form>
      )}
    </RequirePermission>
  );
}
