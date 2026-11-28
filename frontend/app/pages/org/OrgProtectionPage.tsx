import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, Input, Select, Spinner, Textarea, Toggle } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { FormField } from "@/features/backoffice/components/FormField";
import { SettingRow } from "@/features/backoffice/components/SettingRow";
import { useOrgStore } from "@/features/org/store";
import type { OrganizationGuardSettings } from "@/features/shield/api";
import { OrgAiKeyCard } from "@/features/shield/components/OrgAiKeyCard";
import { OrgAlertsCard } from "@/features/shield/components/OrgAlertsCard";
import { useOrganizationGuardSettings, useUpdateOrganizationGuardSettings } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";

const DOMAIN = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const splitList = (value: string) =>
  value
    .split(/[\n,]/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

const schema = z.object({
  login_domains: z
    .string()
    .refine((v) => splitList(v).every((d) => DOMAIN.test(d)), "Chaque domaine doit ressembler à mail.entreprise.tn."),
  keywords: z.string(),
  mode: z.enum(["block", "warn"]),
  allow_override: z.boolean(),
  default_language: z.enum(["fr", "en", "ar", "aeb"]),
});

type Values = z.infer<typeof schema>;

const toValues = (s: OrganizationGuardSettings): Values => ({
  login_domains: s.login_domains.join("\n"),
  keywords: s.keywords.join(", "),
  mode: s.mode,
  allow_override: s.allow_override,
  default_language: s.default_language,
});

/** The company's own sign-in pages and how strictly employees are protected. */
export default function OrgProtectionPage() {
  const organizationId = useOrgStore((state) => state.organizationId);
  const { data: settings, isLoading } = useOrganizationGuardSettings(organizationId);
  const update = useUpdateOrganizationGuardSettings(organizationId);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (settings) reset(toValues(settings));
  }, [settings, reset]);

  const onSubmit = async (values: Values) => {
    try {
      const saved = await update.mutateAsync({
        login_domains: splitList(values.login_domains),
        keywords: splitList(values.keywords),
        mode: values.mode,
        allow_override: values.allow_override,
        default_language: values.default_language,
      });
      reset(toValues(saved));
      toast.success("Protection mise à jour");
    } catch (error) {
      toastApiError(error, "Impossible d'enregistrer la protection.");
    }
  };

  return (
    <>
      <AdminPageHeader
        title="Protection"
        subtitle="Vos pages de connexion officielles. Toute imitation est bloquée sur les postes de vos employés."
      />
      {isLoading || !settings ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-3xl flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
          <SectionCard
            title="Pages de connexion de l'entreprise"
            description="Webmail, VPN, ERP, SSO… Le bouclier reste silencieux sur ces domaines et bloque leurs copies."
          >
            <FormField
              label="Domaines officiels"
              helperText="Un domaine par ligne. Les sous-domaines sont inclus."
              error={errors.login_domains?.message}
            >
              <Textarea rows={4} {...register("login_domains")} placeholder={"mail.ma-societe.tn\nvpn.ma-societe.tn"} />
            </FormField>
            <FormField label="Mots-clés de l'entreprise" helperText="Mots qui trahissent une fausse adresse (4 lettres minimum).">
              <Input {...register("keywords")} placeholder="masociete, msarl" />
            </FormField>
          </SectionCard>

          <SectionCard title="Comportement du bouclier">
            <FormField label="Mode">
              <Controller
                control={control}
                name="mode"
                render={({ field }) => (
                  <Select value={field.value} onChange={field.onChange}>
                    <option value="block">Bloquer la saisie sur les fausses pages</option>
                    <option value="warn">Avertir seulement</option>
                  </Select>
                )}
              />
            </FormField>
            <SettingRow
              title="Autoriser « Continuer quand même »"
              description="Si désactivé, un employé ne peut pas saisir ses identifiants sur une page bloquée."
            >
              <Controller
                control={control}
                name="allow_override"
                render={({ field }) => <Toggle pressed={field.value} onPressedChange={field.onChange} aria-label="Continuer quand même" />}
              />
            </SettingRow>
            <FormField label="Langue par défaut des explications">
              <Controller
                control={control}
                name="default_language"
                render={({ field }) => (
                  <Select value={field.value} onChange={field.onChange}>
                    <option value="fr">Français</option>
                    <option value="en">English</option>
                    <option value="ar">العربية</option>
                    <option value="aeb">Tounsi (Darja)</option>
                  </Select>
                )}
              />
            </FormField>
          </SectionCard>

          <div className="flex justify-end">
            <Button type="submit" disabled={!isDirty || isSubmitting}>
              Enregistrer
            </Button>
          </div>
        </form>
      )}
      {settings && organizationId != null && (
        <div className="flex max-w-3xl flex-col gap-6 px-4 pb-8 md:px-8">
          <OrgAlertsCard organizationId={organizationId} settings={settings} />
          <OrgAiKeyCard organizationId={organizationId} settings={settings} />
        </div>
      )}
    </>
  );
}
