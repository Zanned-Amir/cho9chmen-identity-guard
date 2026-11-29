import { Check } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { PricingEstimator } from "@/features/pricing/components/PricingEstimator";
import { DEFAULT_COMPANY_PRICING, formatDt, planCards, useCompanyPricing } from "@/features/pricing/pricing";
import { PRICING } from "../content";

type Plan = (typeof PRICING.plans)[number];

function PlanCta({ plan, className, children }: { plan: Plan; className: string; children: ReactNode }) {
  return plan.href.startsWith("/") ? (
    <Link to={plan.href} className={className}>
      {children}
    </Link>
  ) : (
    <a href={plan.href} className={className}>
      {children}
    </a>
  );
}

function Features({ items, inverse = false }: { items: readonly string[]; inverse?: boolean }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((feature) => (
        <li key={feature} className={`flex items-start gap-3 text-body ${inverse ? "text-white" : "text-foreground"}`}>
          <Check className={`mt-1 size-4 shrink-0 ${inverse ? "text-orange-300" : "text-success"}`} aria-hidden />
          {feature}
        </li>
      ))}
    </ul>
  );
}

/** People never pay; organisations do. One block per audience instead of three look-alike cards. */
export function LandingPricing() {
  const { data: livePricing } = useCompanyPricing();
  // Live pricing from the backoffice; the defaults only show while it loads.
  const pricing = livePricing ?? DEFAULT_COMPANY_PRICING;
  const [annual, setAnnual] = useState(false);
  const cards = planCards(pricing, annual);
  const [personal, ...organisations] = PRICING.plans;
  const discounts = [
    `Paiement annuel : −${pricing.annual_discount_pct} %`,
    `Votre propre clé IA : −${pricing.own_ai_key_discount_pct} %`,
    `Écoles, associations et secteur public : −${pricing.nonprofit_discount_pct} %`,
    `Essai gratuit de ${pricing.trial_days} jours`,
  ];
  const fromPrice = `dès ${formatDt(Math.min(...pricing.tiers.map((t) => t.price)))}`;
  return (
    <section id="pricing" className="scroll-mt-20 bg-background px-6 py-16 lg:py-28">
      <div className="mx-auto max-w-[1160px]">
        <div className="max-w-[720px]">
          <span className="text-overline text-accent-text">TARIFS</span>
          <h2 className="mt-3 text-h3 text-primary lg:text-h2">{PRICING.title}</h2>
          <p className="mt-3 text-body-lg text-foreground-secondary">{PRICING.subtitle}</p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {/* Personal: the free promise, on navy */}
          <article className="flex flex-col rounded-3xl bg-primary p-8 text-white lg:p-10">
            <h3 className="text-overline text-orange-300">{personal.name.toUpperCase()}</h3>
            <p className="mt-4 text-display leading-none">{personal.price}</p>
            <p className="mt-3 text-body-lg text-navy-100">Pour toujours. Sans compte, sans publicité.</p>
            <div className="mt-8 flex-1">
              <Features items={personal.features} inverse />
            </div>
            <PlanCta
              plan={personal}
              className="text-button mt-10 w-fit rounded-full bg-accent px-7 py-3.5 text-white hover:bg-accent-hover"
            >
              {personal.cta}
            </PlanCta>
          </article>

          {/* Organisations: side by side in one card */}
          <article className="grid rounded-3xl border border-border-subtle bg-white sm:grid-cols-2">
            {organisations.map((plan, index) => (
              <div
                key={plan.key}
                className={`flex flex-col p-8 lg:p-10 ${index > 0 ? "border-t border-border-subtle sm:border-l sm:border-t-0" : ""}`}
              >
                <h3 className="text-h4 text-foreground">{plan.name}</h3>
                <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
                  <span className="text-h2 text-primary">{plan.key === "business" && fromPrice ? fromPrice : plan.price}</span>
                  {plan.period && <span className="text-body-sm text-foreground-secondary">{plan.period}</span>}
                </p>
                <div className="mt-8 flex-1">
                  <Features items={plan.features} />
                </div>
                <PlanCta
                  plan={plan}
                  className="text-button mt-10 rounded-full border border-border-strong px-7 py-3.5 text-center text-primary hover:bg-background-subtle"
                >
                  {plan.cta}
                </PlanCta>
              </div>
            ))}
          </article>
        </div>

        {/* Company plans: one card per bracket, each with who it's for and a worked example */}
        <div className="mt-6 rounded-3xl border border-border-subtle bg-background-subtle p-6 lg:p-8">
          <div className="flex flex-col gap-1 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h3 className="text-h4 text-primary">Offres entreprise</h3>
              <p className="mt-1 text-body-sm text-foreground-secondary">
                Abonnement à partir de {pricing.min_seats} employés, puis par paquets de {pricing.seat_step}. Toute
                l'entreprise paie le prix de sa tranche, HT.
              </p>
            </div>
            <div className="flex flex-col items-start gap-2 lg:items-end">
              <div role="radiogroup" aria-label="Facturation" className="flex rounded-full bg-white p-1 shadow-sm">
                {[
                  { value: false, label: "Mensuel" },
                  { value: true, label: `Annuel −${pricing.annual_discount_pct} %` },
                ].map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    role="radio"
                    aria-checked={annual === option.value}
                    onClick={() => setAnnual(option.value)}
                    className={`text-label rounded-full px-4 py-2 transition-colors ${
                      annual === option.value ? "bg-primary text-white" : "text-foreground-secondary hover:text-primary"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="text-caption text-foreground-muted">
                Au-delà de {pricing.quote_from_seats.toLocaleString("fr-FR")} employés : sur devis.
              </p>
            </div>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card) => (
              <article
                key={card.name}
                className={`relative flex flex-col rounded-2xl bg-white p-5 ${card.highlight ? "ring-2 ring-accent" : "border border-border-subtle"}`}
              >
                {card.highlight && (
                  <span className="text-overline absolute -top-3 left-5 rounded-full bg-accent px-3 py-1 text-white">
                    LE PLUS CHOISI
                  </span>
                )}
                <h4 className="text-h4 text-foreground">{card.name}</h4>
                <p className="text-body-sm text-foreground-secondary">{card.hint}</p>
                <p className="mt-4 text-label text-foreground-secondary">{card.seats}</p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-h3 text-primary">{card.price}</span>
                  <span className="text-caption text-foreground-secondary">
                    / employé / mois{annual ? ", facturé à l'année" : ""}
                  </span>
                </p>
                <p className="mt-4 rounded-xl bg-background-subtle px-3 py-2 text-caption text-foreground">{card.example}</p>
              </article>
            ))}
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {discounts.map((item) => (
              <li key={item} className="flex items-center gap-2 text-body-sm text-foreground">
                <Check className="size-4 shrink-0 text-success" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t border-border-subtle pt-4 text-caption text-foreground-secondary">
            Repères du marché, prix publics par poste et par mois : formation de sensibilisation au phishing de 1,63 à 3,75 $
            (KnowBe4, engagement de 3 ans) ; gestionnaire de mots de passe pour entreprise 8,99 $ (1Password Business, facturé à l'année). Cho9chmen protège au moment
            de la saisie, en tounsi, avec un registre local des vraies marques.
          </p>
        </div>

        <div className="mt-6">
          <PricingEstimator pricing={pricing} />
        </div>
      </div>
    </section>
  );
}
