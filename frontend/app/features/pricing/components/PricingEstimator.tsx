import { Calculator } from "lucide-react";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { billedSeatsFor, type CompanyPricing, type EstimateOptions, estimateCompanyCost, formatDt } from "../pricing";

const OPTIONS: { key: keyof EstimateOptions; label: (p: CompanyPricing) => string }[] = [
  { key: "annual", label: (p) => `Paiement annuel (−${p.annual_discount_pct} %)` },
  { key: "ownAiKey", label: (p) => `Votre propre clé IA (−${p.own_ai_key_discount_pct} %)` },
  { key: "nonprofit", label: (p) => `École, association ou secteur public (−${p.nonprofit_discount_pct} %)` },
];

/** Live cost estimate from the pricing set in the backoffice. */
export function PricingEstimator({ pricing }: { pricing: CompanyPricing }) {
  const step = Math.max(1, pricing.seat_step || 1);
  const minimum = Math.max(step, pricing.min_seats || step);
  const [rawSeats, setSeats] = useState(minimum);
  // Always a whole pack at or above the minimum plan: 50, 60, 70…
  const seats = billedSeatsFor(pricing, rawSeats);
  const [options, setOptions] = useState<EstimateOptions>({ annual: false, ownAiKey: false, nonprofit: false });
  const estimate = estimateCompanyCost(pricing, seats, options);
  const max = Math.max(2000, Math.ceil((pricing.quote_from_seats * 1.5) / step) * step);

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
            min={minimum}
            max={max}
            step={step}
            value={Math.min(seats, max)}
            onChange={(e) => setSeats(Number(e.target.value))}
            aria-label="Nombre d'employés"
            className="h-2 flex-1 cursor-pointer accent-[#0D2853]"
          />
          <div className="flex items-center rounded-xl border border-border">
            <button
              type="button"
              aria-label={`Retirer ${step} employés`}
              disabled={seats <= minimum}
              onClick={() => setSeats(Math.max(minimum, seats - step))}
              className="grid size-10 place-items-center text-primary disabled:text-foreground-muted"
            >
              <Minus className="size-4" />
            </button>
            <input
              id="estimator-seats"
              type="number"
              min={minimum}
              step={step}
              key={seats}
              defaultValue={seats}
              // Committed on blur/Enter, so typing "75" isn't snapped to a pack after the first digit.
              onBlur={(e) => setSeats(Number(e.target.value) || minimum)}
              onKeyDown={(e) => {
                if (e.key === "Enter") setSeats(Number(e.currentTarget.value) || minimum);
              }}
              className="w-20 border-x border-border py-2 text-center text-body text-foreground [appearance:textfield]"
            />
            <button
              type="button"
              aria-label={`Ajouter ${step} employés`}
              onClick={() => setSeats(seats + step)}
              className="grid size-10 place-items-center text-primary"
            >
              <Plus className="size-4" />
            </button>
          </div>
        </div>
        <p className="mt-2 text-caption text-foreground-secondary">
          Par paquets de {step} employés, à partir de {minimum}.
        </p>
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
          équipe et le support. Abonnement minimum : {minimum} employés, puis par paquets de {step}. Toute l'entreprise
          paie le prix de sa tranche ; les réductions se cumulent.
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
              <dt className="text-navy-100">Employés facturés</dt>
              <dd className="text-right">{estimate.billedSeats.toLocaleString("fr-FR")}</dd>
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
