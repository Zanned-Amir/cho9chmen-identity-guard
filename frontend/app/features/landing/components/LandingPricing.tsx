import { Check } from "lucide-react";
import { Link } from "react-router";
import { PRICING } from "../content";

export function LandingPricing() {
  return (
    <section id="pricing" className="scroll-mt-20 bg-background px-6 py-16 lg:py-28">
      <div className="mx-auto max-w-[720px] text-center">
        <h2 className="text-h3 text-primary lg:text-h2">{PRICING.title}</h2>
        <p className="mt-3 text-body-lg text-foreground-secondary">{PRICING.subtitle}</p>
      </div>
      <div className="mx-auto mt-12 grid max-w-[1160px] gap-6 lg:grid-cols-3">
        {PRICING.plans.map((plan) => {
          const featured = plan.key === "business";
          const ctaClass = featured
            ? "bg-accent text-white hover:bg-accent-hover"
            : "border border-border-strong bg-white text-primary hover:bg-background-subtle";
          const cta = plan.href.startsWith("/") ? (
            <Link to={plan.href} className={`text-button mt-8 rounded-full px-7 py-3.5 text-center ${ctaClass}`}>
              {plan.cta}
            </Link>
          ) : (
            <a href={plan.href} className={`text-button mt-8 rounded-full px-7 py-3.5 text-center ${ctaClass}`}>
              {plan.cta}
            </a>
          );

          return (
            <article
              key={plan.key}
              className={`flex flex-col rounded-3xl border p-7 ${featured ? "border-accent bg-white shadow-[0_20px_60px_rgba(13,40,83,0.12)]" : "border-border-subtle bg-background-subtle"}`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-h4 text-foreground">{plan.name}</h3>
              </div>
              <p className="mt-4 flex flex-wrap items-baseline gap-1 border-b border-border-subtle pb-6">
                <span className="text-h2 text-primary">{plan.price}</span>
                {plan.period && <span className="text-body-sm text-foreground-secondary">{plan.period}</span>}
              </p>
              <ul className="mt-6 flex flex-1 flex-col gap-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-3 text-body text-foreground">
                    <Check className="size-5 shrink-0 text-success" aria-hidden />
                    {feature}
                  </li>
                ))}
              </ul>
              {cta}
            </article>
          );
        })}
      </div>
    </section>
  );
}
