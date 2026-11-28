import { useState } from "react";
import { Link } from "react-router";
import { CheckCircle2, Circle, ListChecks, Radar } from "lucide-react";
import { SectionCard } from "@/components/common/SectionCard";
import { StatusPill } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { useOrgStore } from "@/features/org/store";
import type { OrganizationGuardSettings } from "@/features/shield/api";
import { GuardStatsView } from "@/features/shield/components/GuardStatsView";
import { useCompanyImitations, useOrganizationGuardSettings, useOrganizationGuardStats } from "@/features/shield/hooks";
import { cn } from "@/lib/utils";

const timeFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });

interface SetupStep {
  done: boolean;
  optional?: boolean;
  title: string;
  hint: string;
  to: string;
}

const setupStepsOf = (s: OrganizationGuardSettings, hasActivity: boolean): SetupStep[] => {
  const pending = s.login_domains.filter((d) => !s.approved_login_domains.includes(d)).length;
  return [
    {
      done: s.login_domains.length > 0,
      title: "Déclarer vos pages de connexion",
      hint: "Webmail, VPN, ERP : le bouclier bloque leurs copies.",
      to: "/org/protection?tab=domains",
    },
    {
      done: s.login_domains.length > 0 && pending === 0,
      title: "Domaines vérifiés par Cho9chmen",
      hint:
        s.login_domains.length === 0
          ? "Après déclaration, notre équipe vérifie qu'ils sont bien à vous."
          : pending > 0
            ? `${pending} en cours de vérification ; vos employés sont déjà protégés.`
            : "Leurs copies sont bloquées pour tous les utilisateurs.",
      to: "/org/protection?tab=domains",
    },
    {
      done: Boolean(s.alert_email || s.alert_webhook_hint),
      title: "Prévenir votre équipe sécurité",
      hint: "E-mail ou Slack/Teams quand une page vous imite.",
      to: "/org/protection?tab=alerts",
    },
    {
      done: hasActivity,
      title: "Inscrire les postes",
      hint: hasActivity
        ? "Des postes inscrits envoient déjà des vérifications."
        : "Partagez le code d'inscription avec vos employés.",
      to: "/org/enrollment",
    },
    {
      done: s.ai_key_status === "connected",
      optional: true,
      title: "Votre propre clé IA",
      hint: "Facultatif : l'analyse utilise votre crédit Anthropic.",
      to: "/org/protection?tab=ai",
    },
  ];
};

/** The company's protection summary: counts and attacker domains only, no employee names, no URLs visited. */
export default function OrgOverviewPage() {
  const organizationId = useOrgStore((state) => state.organizationId);
  const [days, setDays] = useState(30);
  const { data, isLoading } = useOrganizationGuardStats(organizationId, days);
  const { data: settings } = useOrganizationGuardSettings(organizationId);
  const { data: imitations } = useCompanyImitations(organizationId);

  const steps = settings ? setupStepsOf(settings, (data?.totals.checks ?? 0) > 0) : [];
  const required = steps.filter((s) => !s.optional);
  const doneCount = required.filter((s) => s.done).length;

  return (
    <>
      <AdminPageHeader
        title="Vue d'ensemble"
        subtitle="Ce que le bouclier a arrêté pour votre entreprise. Aucun nom d'employé, aucune adresse visitée."
      />
      <div className="flex flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {settings && (
            <SectionCard
              icon={ListChecks}
              title="Mise en place"
              description={`${doneCount} étape${doneCount > 1 ? "s" : ""} sur ${required.length} terminée${doneCount > 1 ? "s" : ""}.`}
            >
              <ul className="flex flex-col divide-y divide-border-subtle">
                {steps.map((step) => (
                  <li key={step.title}>
                    <Link to={step.to} className="flex items-start gap-3 py-3 transition-colors hover:bg-background-subtle">
                      {step.done ? (
                        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-label="Terminé" />
                      ) : (
                        <Circle className="mt-0.5 size-5 shrink-0 text-foreground-muted" aria-label="À faire" />
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className={cn("text-label", step.done ? "text-foreground-secondary" : "text-foreground")}>
                          {step.title}
                          {step.optional && <span className="ms-2 text-caption text-foreground-muted">facultatif</span>}
                        </span>
                        <span className="text-body-sm text-foreground-secondary">{step.hint}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          <SectionCard
            icon={Radar}
            title="Pages qui imitent votre entreprise"
            description="Fausses adresses arrêtées par le bouclier, chez vos employés ou chez n'importe quel utilisateur."
          >
            {!imitations || imitations.length === 0 ? (
              <p className="rounded-xl bg-background-subtle px-4 py-6 text-center text-body-sm text-foreground-secondary">
                Aucune imitation détectée récemment. Si une page copie vos pages de connexion, elle apparaîtra ici et votre
                équipe sécurité sera prévenue.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-border-subtle">
                {imitations.map((item) => (
                  <li key={item.fake_domain} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-mono text-body-sm text-error" dir="ltr">
                        {item.fake_domain}
                      </span>
                      <span className="text-caption text-foreground-secondary">
                        Imite {item.imitated_domain} · vue le {timeFormat.format(new Date(item.last_seen_at))}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <StatusPill tone="error">
                        {item.detections} détection{item.detections > 1 ? "s" : ""}
                      </StatusPill>
                      {item.alerted && <StatusPill tone="info">Équipe prévenue</StatusPill>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-caption text-foreground-muted">Liste gardée en mémoire depuis le dernier redémarrage du service.</p>
          </SectionCard>
        </div>

        <GuardStatsView stats={data} isLoading={isLoading} days={days} onDaysChange={setDays} />
      </div>
    </>
  );
}
