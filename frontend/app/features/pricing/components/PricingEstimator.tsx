import { Calculator } from "lucide-react";
import { useState } from "react";
import { type CompanyPricing, type EstimateOptions, estimateCompanyCost, formatDt } from "../pricing";

const OPTIONS: { key: keyof EstimateOptions; label: (p: CompanyPricing) => string }[] = [
  { key: "annual", label: (p) => `Paiement annuel (−${p.annual_discount_pct} %)` },
  { key: "ownAiKey", label: (p) => `Votre propre clé IA (−${p.own_ai_key_discount_pct} %)` },
  { key: "nonprofit", label: (p) => `École, association ou secteur public (−${p.nonprofit_discount_pct} %)` },
];

/** Live cost estimate from the pricing set in the backoffice. */
export function PricingEstimator({ pricing }: { pricing: CompanyPricing }) {
  const [seats, setSeats] = useState(50);
  const [options, setOptions] = useState<EstimateOptions>({ annual: false, ownAiKey: false, nonprofit: false });
  const estimate = estimateCompanyCost(pricing, seats, options);
  const max = Math.max(2000, pricing.quote_from_seats * 2);

  return (
    <div className="grid gap-6 rounded-3xl border border-border-subtle bg-white p-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:p-8">
      <div>
        <h3 className="flex items-center gap-2 text-h4 text-primary">
          <Calculator className="size-5" aria-hidden />
          Estimer le coût pour votre entreprise
        </h3>
        <label className="mt-6 block text-label text-foreground" htmlFor="estimator-seats">
          Nombre d'employés
        </label>
        <div className="mt-3 flex items-center gap-4">
          <input
            type="range"
            min={1}
            max={max}
            value={Math.min(seats, max)}
            onChange={(e) => setSeats(Number(e.target.value))}
            aria-label="Nombre d'employés"
            className="h-2 flex-1 cursor-pointer accent-[#0D2853]"
          />
          <input
            id="estimator-seats"
            type="number"
            min={1}
            value={seats}
            onChange={(e) => setSeats(Math.max(1, Number(e.target.value) || 1))}
            className="w-24 rounded-xl border border-border px-3 py-2 text-body text-foreground"
          />
        </div>
        <ul className="mt-6 flex flex-col gap-3">
          {OPTIONS.map((option) => (
            <li key={option.key}>
              <label className="flex cursor-pointer items-center gap-3 text-body text-foreground">
                <input
                  type="checkbox"
                  checked={options[option.key]}
                  onChange={(e) => setOptions((o) => ({ ...o, [option.key]: e.target.checked }))}
                  className="size-4 accent-[#0D2853]"
                />
                {option.label(pricing)}
              </label>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-body-sm text-foreground-secondary">
          Le prix par employé couvre l'analyse par l'IA des pages de connexion inconnues, l'hébergement, les alertes à votre
          équipe et le support. Toute l'entreprise paie le prix de sa tranche ; les réductions se cumulent.
        </p>
      </div>

      <div className="flex flex-col justify-between rounded-2xl bg-primary p-6 text-white">
        {estimate.free ? (
          <div>
            <p className="text-overline text-orange-300">VOTRE ESTIMATION</p>
            <p className="mt-3 text-h2">Gratuit</p>
            <p className="mt-2 text-body text-navy-100">
              Jusqu'à {pricing.free_seats} employés, Cho9chmen ne coûte rien à votre entreprise.
            </p>
          </div>
        ) : (
          <div>
            <p className="text-overline text-orange-300">VOTRE ESTIMATION</p>
            <p className="mt-3 text-h2">
              {formatDt(estimate.monthly)}
              <span className="text-body text-navy-100"> / mois HT</span>
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-y-2 text-body-sm">
              <dt className="text-navy-100">Par employé</dt>
              <dd className="text-right">
                {formatDt(estimate.perSeat)}
                {estimate.discountPct > 0 && <span className="text-navy-100"> (−{estimate.discountPct} %)</span>}
              </dd>
              <dt className="text-navy-100">TTC (TVA {pricing.vat_pct} %)</dt>
              <dd className="text-right">{formatDt(estimate.monthlyWithVat)} / mois</dd>
              <dt className="text-navy-100">Sur un an HT</dt>
              <dd className="text-right">{formatDt(estimate.yearly)}</dd>
            </dl>
          </div>
        )}
        <p className="mt-6 text-caption text-navy-100">
          {estimate.onQuote
            ? `Au-delà de ${pricing.quote_from_seats.toLocaleString("fr-FR")} employés, nous établissons un devis sur mesure.`
            : `Essai gratuit de ${pricing.trial_days} jours. Tarifs indicatifs, à confirmer lors de la création du compte.`}
        </p>
      </div>
    </div>
  );
}
