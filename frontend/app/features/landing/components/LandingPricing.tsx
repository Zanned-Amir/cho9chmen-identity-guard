import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { PricingEstimator } from "@/features/pricing/components/PricingEstimator";
import { bracketLabels, formatDt, useCompanyPricing } from "@/features/pricing/pricing";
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
  const { data: pricing } = useCompanyPricing();
  const [personal, ...organisations] = PRICING.plans;
  // Live pricing from the backoffice; the static copy is only a fallback while it loads.
  const tiers = pricing ? bracketLabels(pricing) : PRICING.tiers;
  const discounts = pricing
    ? [
        `Paiement annuel : −${pricing.annual_discount_pct} %`,
        `Votre propre clé IA : −${pricing.own_ai_key_discount_pct} %`,
        `Écoles, associations et secteur public : −${pricing.nonprofit_discount_pct} %`,
      ]
    : PRICING.discounts;
  const fromPrice = pricing ? `dès ${formatDt(Math.min(...pricing.tiers.map((t) => t.price)))}` : null;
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

        {/* Volume pricing for companies */}
        <div className="mt-6 rounded-3xl border border-border-subtle bg-background-subtle p-6 lg:p-8">
          <div className="flex flex-col gap-1 lg:flex-row lg:items-baseline lg:justify-between">
            <h3 className="text-h4 text-primary">Tarif entreprise selon la taille de l'équipe</h3>
            <p className="text-body-sm text-foreground-secondary">Toute l'équipe paie le prix de sa tranche.</p>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {tiers.map((tier, index) => (
              <div
                key={tier.seats}
                className={`flex flex-col rounded-2xl bg-white p-4 ${index === 0 ? "ring-1 ring-success/40" : ""}`}
              >
                <span className="text-label text-foreground-secondary">{tier.seats}</span>
                <span className={`mt-2 text-h4 ${index === 0 ? "text-success" : "text-primary"}`}>{tier.price}</span>
                <span className="text-caption text-foreground-muted">{tier.note}</span>
              </div>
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
        </div>

        {pricing && (
          <div className="mt-6">
            <PricingEstimator pricing={pricing} />
          </div>
        )}
      </div>
    </section>
  );
}
