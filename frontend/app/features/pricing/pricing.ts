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
  tiers: PricingTier[];
  quote_from_seats: number;
  annual_discount_pct: number;
  own_ai_key_discount_pct: number;
  nonprofit_discount_pct: number;
  vat_pct: number;
  trial_days: number;
}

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
export function estimateCompanyCost(pricing: CompanyPricing, seats: number, options: EstimateOptions): Estimate {
  const n = Math.max(1, Math.floor(seats));
  const onQuote = n > pricing.quote_from_seats;
  if (n <= pricing.free_seats) {
    return { free: true, bracketPrice: 0, perSeat: 0, monthly: 0, monthlyWithVat: 0, yearly: 0, discountPct: 0, onQuote };
  }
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

/** "11 – 50", "1 001 +" labels for the brackets. */
export function bracketLabels(pricing: CompanyPricing) {
  const tiers = [...pricing.tiers].sort((a, b) => a.min_seats - b.min_seats);
  const n = (v: number) => v.toLocaleString("fr-FR");
  return [
    { seats: `1 – ${n(pricing.free_seats)} employés`, price: "Gratuit", note: "Pour les TPE" },
    ...tiers.map((t, i) => ({
      seats: tiers[i + 1] ? `${n(t.min_seats)} – ${n(tiers[i + 1].min_seats - 1)}` : `${n(t.min_seats)} +`,
      price: formatDt(t.price),
      note: tiers[i + 1] ? "par employé / mois" : "par employé / mois, ou sur devis",
    })),
  ];
}
