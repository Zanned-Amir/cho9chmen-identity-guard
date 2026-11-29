import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { useSearchParams } from "react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { BadgeCheck, CircleDashed } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, Input, Select, Spinner, Tabs, Textarea, Toggle } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { FormField } from "@/features/backoffice/components/FormField";
import { SettingRow } from "@/features/backoffice/components/SettingRow";
import { useOrgStore } from "@/features/org/store";
import type { OrganizationGuardSettings } from "@/features/shield/api";
import { OrgAiKeyCard } from "@/features/shield/components/OrgAiKeyCard";
import { OrgAlertsCard } from "@/features/shield/components/OrgAlertsCard";
import { OrgPushCard } from "@/features/shield/components/OrgPushCard";
import { useOrganizationGuardSettings, useUpdateOrganizationGuardSettings } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";
import { cn } from "@/lib/utils";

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
  blocked_domains: z
    .string()
    .refine((v) => splitList(v).every((d) => DOMAIN.test(d)), "Chaque site doit ressembler à wetransfer.com."),
  trusted_domains: z
    .string()
    .refine((v) => splitList(v).every((d) => DOMAIN.test(d)), "Chaque site doit ressembler à partenaire.tn."),
  mode: z.enum(["block", "warn"]),
  allow_override: z.boolean(),
  default_language: z.enum(["fr", "en", "ar", "aeb"]),
});

type Values = z.infer<typeof schema>;

const toValues = (s: OrganizationGuardSettings): Values => ({
  login_domains: s.login_domains.join("\n"),
  keywords: s.keywords.join(", "),
  blocked_domains: (s.blocked_domains ?? []).join("\n"),
  trusted_domains: (s.trusted_domains ?? []).join("\n"),
  mode: s.mode,
  allow_override: s.allow_override,
  default_language: s.default_language,
});

const TABS = [
  { key: "domains", label: "Pages de connexion" },
  { key: "rules", label: "Sites bloqués" },
  { key: "behaviour", label: "Comportement" },
  { key: "alerts", label: "Alertes" },
  { key: "ai", label: "Clé IA" },
] as const;

/** Approved domains block copies for everyone; pending ones protect only this company's staff. */
function DomainStatusList({ settings }: { settings: OrganizationGuardSettings }) {
  if (settings.login_domains.length === 0) return null;
  const pending = settings.login_domains.filter((d) => !settings.approved_login_domains.includes(d));
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-background-subtle px-4 py-3">
      <div className="flex flex-wrap gap-1.5">
        {settings.login_domains.map((domain) => {
          const approved = settings.approved_login_domains.includes(domain);
          return (
            <span
              key={domain}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-caption",
                approved ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700",
              )}
            >
              {approved ? <BadgeCheck className="size-3.5" /> : <CircleDashed className="size-3.5" />}
              {domain}
            </span>
          );
        })}
      </div>
      <p className="text-body-sm text-foreground-secondary">
        {pending.length === 0
          ? "Tous vos domaines sont vérifiés : leurs copies sont bloquées pour tous les utilisateurs de Cho9chmen."
          : `${pending.length} domaine${pending.length > 1 ? "s" : ""} en cours de vérification par l'équipe Cho9chmen. Ils protègent déjà vos employés inscrits ; après vérification, leurs copies seront aussi bloquées pour tous les autres utilisateurs.`}
      </p>
    </div>
  );
}

/** The company's own sign-in pages, how strictly employees are protected, alerts and AI key. */
export default function OrgProtectionPage() {
  const organizationId = useOrgStore((state) => state.organizationId);
  const { data: settings, isLoading } = useOrganizationGuardSettings(organizationId);
  const update = useUpdateOrganizationGuardSettings(organizationId);
  const [searchParams, setSearchParams] = useSearchParams();
  const tabIndex = Math.max(
    0,
    TABS.findIndex((t) => t.key === searchParams.get("tab")),
  );
  const tab = TABS[tabIndex].key;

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
        blocked_domains: splitList(values.blocked_domains),
        trusted_domains: splitList(values.trusted_domains),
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
        subtitle="Vos pages de connexion officielles, le comportement du bouclier, les alertes de votre équipe sécurité et votre clé IA."
      />
      {isLoading || !settings || organizationId == null ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : (
        <div className="flex max-w-3xl flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
          <div className="overflow-x-auto border-b border-border-subtle">
            <Tabs
              items={TABS.map((t) => t.label)}
              activeIndex={tabIndex}
              onChange={(index) => setSearchParams({ tab: TABS[index].key }, { replace: true })}
            />
          </div>

          {/* Both form tabs stay mounted so unsaved edits survive a tab switch. */}
          <form
            onSubmit={handleSubmit(onSubmit)}
            className={cn("flex flex-col gap-6", tab !== "domains" && tab !== "rules" && tab !== "behaviour" && "hidden")}
          >
            <div className={cn(tab !== "domains" && "hidden")}>
              <SectionCard
                title="Pages de connexion de l'entreprise"
                description="Webmail, VPN, ERP, SSO… Le bouclier reste silencieux sur ces domaines pour vos employés et bloque leurs copies."
              >
                <FormField
                  label="Domaines officiels"
                  helperText="Un domaine par ligne. Les sous-domaines sont inclus."
                  error={errors.login_domains?.message}
                >
                  <Textarea rows={4} {...register("login_domains")} placeholder={"mail.ma-societe.tn\nvpn.ma-societe.tn"} />
                </FormField>
                <DomainStatusList settings={settings} />
                <FormField label="Mots-clés de l'entreprise" helperText="Mots qui trahissent une fausse adresse (4 lettres minimum).">
                  <Input {...register("keywords")} placeholder="masociete, msarl" />
                </FormField>
              </SectionCard>
            </div>

            <div className={cn("flex flex-col gap-6", tab !== "rules" && "hidden")}>
              <SectionCard
                title="Sites interdits"
                description="Vos employés ne pourront jamais saisir un mot de passe, un code ou une carte sur ces sites (messagerie personnelle, partage de fichiers, outils non approuvés…). Le reste du site reste consultable."
              >
                <FormField
                  label="Sites où la saisie d'identifiants est interdite"
                  helperText="Un domaine par ligne. Les sous-domaines sont inclus."
                  error={errors.blocked_domains?.message}
                >
                  <Textarea rows={4} {...register("blocked_domains")} placeholder={"wetransfer.com\nmail.yahoo.com"} />
                </FormField>
              </SectionCard>
              <SectionCard
                title="Sites de confiance"
                description="Partenaires, fournisseurs ou outils internes : le bouclier ne les interrompt jamais pour vos employés. Ils ne deviennent pas « officiels » pour les autres utilisateurs."
              >
                <FormField
                  label="Sites de confiance"
                  helperText="Un domaine par ligne. Un site ne peut pas être à la fois interdit et de confiance."
                  error={errors.trusted_domains?.message}
                >
                  <Textarea rows={4} {...register("trusted_domains")} placeholder={"portail.partenaire.tn\nerp-fournisseur.com"} />
                </FormField>
              </SectionCard>
              <p className="text-body-sm text-foreground-secondary">
                Les règles de détection (fausses adresses, imitations, analyse IA) sont gérées par Cho9chmen et mesurées sur notre
                jeu de test : vous ajoutez vos propres règles, sans affaiblir la protection.
              </p>
            </div>

            <div className={cn(tab !== "behaviour" && "hidden")}>
              <SectionCard title="Comportement du bouclier" description="S'applique aux postes inscrits avec votre code.">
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
                  description="Si désactivé, un employé ne peut pas saisir ses identifiants sur une page bloquée. Chaque passage est compté, jamais nominatif."
                >
                  <Controller
                    control={control}
                    name="allow_override"
                    render={({ field }) => (
                      <Toggle pressed={field.value} onPressedChange={field.onChange} aria-label="Continuer quand même" />
                    )}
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
            </div>

            <div className="flex items-center justify-end gap-3">
              {isDirty && <span className="text-body-sm text-foreground-secondary">Modifications non enregistrées</span>}
              <Button type="submit" disabled={!isDirty || isSubmitting}>
                Enregistrer
              </Button>
            </div>
          </form>

          {tab === "alerts" && (
            <>
              <OrgAlertsCard organizationId={organizationId} settings={settings} />
              <OrgPushCard organizationId={organizationId} />
            </>
          )}
          {tab === "ai" && <OrgAiKeyCard organizationId={organizationId} settings={settings} />}
        </div>
      )}
    </>
  );
}
