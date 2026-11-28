import { ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { SectionCard } from "@/components/common/SectionCard";
import { SegmentedControl, Spinner } from "@/components/ui";
import { KPICard } from "@/features/backoffice/components/KpiCard";
import { LineChartCard as LineChart } from "@/features/backoffice/components/LineChart";
import type { GuardStats } from "../api";

export const PERIOD_OPTIONS = [
  { value: "7", label: "7 jours" },
  { value: "30", label: "30 jours" },
  { value: "90", label: "90 jours" },
];

const number = (value: number) => value.toLocaleString("fr-FR");

/** Aggregate counters only: never a URL, a user or a browsing trail. */
export function GuardStatsView({
  stats,
  isLoading,
  days,
  onDaysChange,
}: {
  stats: GuardStats | undefined;
  isLoading: boolean;
  days: number;
  onDaysChange: (days: number) => void;
}) {
  if (isLoading && !stats) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  const totals = stats?.totals;
  const blockRate = totals?.checks ? Math.round((totals.blocks / totals.checks) * 100) : 0;
  const maxBrand = Math.max(1, ...(stats?.top_imitated_brands.map((b) => b.count) ?? [1]));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <SegmentedControl
          options={PERIOD_OPTIONS}
          value={String(days)}
          onChange={(value: string) => onDaysChange(Number(value))}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KPICard title="Vérifications de pages sensibles" value={number(totals?.checks ?? 0)} />
        <KPICard title="Saisies bloquées" value={number(totals?.blocks ?? 0)} change={`${blockRate} %`} comparisonLabel="des vérifications" positive={false} />
        <KPICard title="Avertissements" value={number(totals?.warnings ?? 0)} />
        <KPICard title="« Continuer quand même »" value={number(totals?.overrides ?? 0)} />
        <KPICard title="Temps de décision moyen" value={`${totals?.average_latency_ms ?? 0} ms`} />
      </div>

      {(stats?.per_day.length ?? 0) === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="size-7 text-primary" />}
          title="Aucune vérification sur la période"
          description="Les compteurs apparaissent dès que l'extension vérifie une page qui demande un mot de passe, un code ou une carte."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <LineChart
            className="xl:col-span-2"
            title="Activité du bouclier par jour"
            data={stats?.per_day ?? []}
            xAxisKey="day"
            series={[
              { dataKey: "checks", label: "Vérifications", color: "var(--color-primary)" },
              { dataKey: "warnings", label: "Avertissements", color: "var(--color-warning)" },
              { dataKey: "blocks", label: "Blocages", color: "var(--color-error)" },
            ]}
          />

          <SectionCard title="Marques les plus imitées" description="Noms de marques uniquement, jamais d'adresse visitée.">
            {(stats?.top_imitated_brands.length ?? 0) === 0 ? (
              <p className="text-body-sm text-foreground-muted">Aucune imitation détectée.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {stats?.top_imitated_brands.map((brand) => (
                  <li key={brand.brand} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate text-body-sm text-foreground">{brand.brand}</span>
                      <span className="text-label text-primary">{number(brand.count)}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-background-subtle">
                      <div
                        className="h-full rounded-full bg-error"
                        style={{ width: `${(brand.count / maxBrand) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      )}
    </div>
  );
}
