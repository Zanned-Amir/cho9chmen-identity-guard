import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";

export interface PricingTier {
  min_seats: number;
  price: number;
}

/** Company pricing, edited in the backoffice (/backoffice/shield/pricing). DT, excluding VAT. */
export interface CompanyPricing {
  currency: string;
  free_seats: number;
  /** Smallest paid plan (companies are billed for at least this many employees). */
  min_seats: number;
  /** Seats are sold in packs of this size. */
  seat_step: number;
  tiers: PricingTier[];
  quote_from_seats: number;
  annual_discount_pct: number;
  own_ai_key_discount_pct: number;
  nonprofit_discount_pct: number;
  vat_pct: number;
  trial_days: number;
}

/** Same defaults as the backend, shown while the live pricing loads. */
export const DEFAULT_COMPANY_PRICING: CompanyPricing = {
  currency: "DT",
  free_seats: 0,
  min_seats: 50,
  seat_step: 10,
  tiers: [
    { min_seats: 50, price: 6 },
    { min_seats: 200, price: 5.5 },
    { min_seats: 500, price: 5 },
    { min_seats: 1000, price: 4.5 },
  ],
  quote_from_seats: 2000,
  annual_discount_pct: 17,
  own_ai_key_discount_pct: 10,
  nonprofit_discount_pct: 30,
  vat_pct: 19,
  trial_days: 30,
};

export type CompanyPricingPayload = Omit<CompanyPricing, "currency">;

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((r) => r.data.data);

export const pricingApi = {
  get: () => unwrap<CompanyPricing>(api.get("/security/shield/pricing")),
  update: (payload: Partial<CompanyPricingPayload>) =>
    unwrap<CompanyPricing>(api.patch("/security/shield/admin/pricing", payload)),
};

const PRICING = ["pricing"] as const;

export function useCompanyPricing() {
  return useQuery({ queryKey: PRICING, queryFn: pricingApi.get, staleTime: 5 * 60_000 });
}

export function useUpdateCompanyPricing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: pricingApi.update,
    onSuccess: (data) => queryClient.setQueryData(PRICING, data),
  });
}

export interface EstimateOptions {
  annual: boolean;
  ownAiKey: boolean;
  nonprofit: boolean;
}

export interface Estimate {
  free: boolean;
  /** Employees billed: at least the minimum plan, rounded up to a full pack. */
  billedSeats: number;
  /** Price of the bracket the company falls in, per employee per month, before discounts. */
  bracketPrice: number;
  /** Per employee per month after discounts (excl. VAT). */
  perSeat: number;
  monthly: number;
  monthlyWithVat: number;
  yearly: number;
  discountPct: number;
  onQuote: boolean;
}

/** The whole company pays its bracket's price; discounts stack (each applies to what's left). */
/** Billed seats: never below the minimum plan, always a whole number of packs (50, 60, 70…). */
export function billedSeatsFor(pricing: CompanyPricing, seats: number) {
  const step = Math.max(1, pricing.seat_step || 1);
  return Math.max(pricing.min_seats || step, Math.ceil(Math.max(1, seats) / step) * step);
}

export function estimateCompanyCost(pricing: CompanyPricing, seats: number, options: EstimateOptions): Estimate {
  const requested = Math.max(1, Math.floor(seats));
  const onQuote = requested > pricing.quote_from_seats;
  if (pricing.free_seats > 0 && requested <= pricing.free_seats) {
    return { free: true, billedSeats: 0, bracketPrice: 0, perSeat: 0, monthly: 0, monthlyWithVat: 0, yearly: 0, discountPct: 0, onQuote };
  }
  const n = billedSeatsFor(pricing, requested);
  const tiers = [...pricing.tiers].sort((a, b) => a.min_seats - b.min_seats);
  const bracket = [...tiers].reverse().find((t) => n >= t.min_seats) ?? tiers[0];
  const factors = [
    options.annual ? pricing.annual_discount_pct : 0,
    options.ownAiKey ? pricing.own_ai_key_discount_pct : 0,
    options.nonprofit ? pricing.nonprofit_discount_pct : 0,
  ].map((pct) => 1 - pct / 100);
  const factor = factors.reduce((a, b) => a * b, 1);
  const perSeat = bracket.price * factor;
  const monthly = perSeat * n;
  return {
    free: false,
    billedSeats: n,
    bracketPrice: bracket.price,
    perSeat,
    monthly,
    monthlyWithVat: monthly * (1 + pricing.vat_pct / 100),
    yearly: monthly * 12,
    discountPct: Math.round((1 - factor) * 100),
    onQuote,
  };
}

export const formatDt = (value: number) =>
  `${value.toLocaleString("fr-FR", { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 })} DT`;

const PLAN_NAMES = ["Équipe", "PME", "Entreprise", "Grand compte", "Groupe", "Groupe+"];
const PLAN_HINTS = [
  "Startups, cabinets, agences",
  "PME et administrations régionales",
  "Entreprises multi-sites",
  "Banques, opérateurs, grands groupes",
  "Très grands comptes",
  "Très grands comptes",
];

export interface PlanCard {
  name: string;
  hint: string;
  seats: string;
  price: string;
  /** A worked example at the bottom of the bracket, so the price has a concrete reference. */
  example: string;
  highlight: boolean;
}

/** One card per bracket: a plan name, who it's for, the per-employee price and a worked example. */
export function planCards(pricing: CompanyPricing, annual = false): PlanCard[] {
  const factor = annual ? 1 - pricing.annual_discount_pct / 100 : 1;
  const tiers = [...pricing.tiers].sort((a, b) => a.min_seats - b.min_seats);
  const n = (v: number) => v.toLocaleString("fr-FR");
  return tiers.map((t, i) => {
    const from = Math.max(t.min_seats, pricing.min_seats);
    const next = tiers[i + 1];
    return {
      name: PLAN_NAMES[i] ?? `Tranche ${i + 1}`,
      hint: PLAN_HINTS[i] ?? "",
      seats: next ? `${n(from)} – ${n(next.min_seats - 1)} employés` : `${n(from)} employés et +`,
      price: formatDt(Math.round(t.price * factor * 100) / 100),
      example: `ex. ${n(from)} employés : ${formatDt(Math.round(from * t.price * factor))} / mois HT`,
      highlight: i === 1,
    };
  });
}
