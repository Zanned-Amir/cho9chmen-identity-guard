import { Download, FileBarChart, Printer } from "lucide-react";
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState } from "@/components/common/EmptyState";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, SegmentedControl, Spinner } from "@/components/ui";
import { KPICard } from "@/features/backoffice/components/KpiCard";
import type { GuardMonthlyReport } from "../api";

const MONTH_OPTIONS = [
  { value: "3", label: "3 mois" },
  { value: "6", label: "6 mois" },
  { value: "12", label: "12 mois" },
];

type Month = GuardMonthlyReport["series"][number];

const number = (value: number) => value.toLocaleString("fr-FR");
const monthLabel = (month: string, long = false) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString("fr-FR", { month: long ? "long" : "short", year: long ? "numeric" : "2-digit" });
const rate = (part: number, total: number) => (total ? Math.round((part / total) * 1000) / 10 : 0);

/** Change vs the previous month, or nothing when there is no previous value to compare with. */
function delta(current: number, previous: number | undefined) {
  if (previous === undefined || previous === 0) return undefined;
  const pct = Math.round(((current - previous) / previous) * 100);
  return { change: `${pct > 0 ? "+" : ""}${pct} %`, trend: pct >= 0 ? ("up" as const) : ("down" as const) };
}

function exportCsv(series: Month[], filename: string, withCompanies: boolean) {
  const header = ["mois", "verifications", "avertissements", "blocages", "taux_blocage_pct", "continuer_quand_meme", "analyses_ia", "latence_moyenne_ms"];
  if (withCompanies) header.push("entreprises_actives");
  const lines = series.map((m) =>
    [m.month, m.checks, m.warnings, m.blocks, rate(m.blocks, m.checks), m.overrides, m.ai_calls, m.average_latency_ms, ...(withCompanies ? [m.companies] : [])].join(","),
  );
  const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** Monthly report: counts only, never a URL, a user or a browsing trail. */
export function MonthlyReportView({
  report,
  isLoading,
  months,
  onMonthsChange,
  scope,
  extraKpis,
}: {
  report: GuardMonthlyReport | undefined;
  isLoading: boolean;
  months: number;
  onMonthsChange: (months: number) => void;
  scope: "platform" | "company";
  extraKpis?: ReactNode;
}) {
  if (isLoading && !report) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  const series = report?.series ?? [];
  const current = series.at(-1);
  const previous = series.at(-2);
  const hasData = series.some((m) => m.checks > 0);
  const totals = series.reduce(
    (acc, m) => ({ checks: acc.checks + m.checks, blocks: acc.blocks + m.blocks, warnings: acc.warnings + m.warnings }),
    { checks: 0, blocks: 0, warnings: 0 },
  );
  const chartData = series.map((m) => ({ ...m, label: monthLabel(m.month) }));
  const kpi = (value: number, prev: number | undefined, goodWhenUp = true) => {
    const d = delta(value, prev);
    return d ? { change: d.change, trend: d.trend, positive: goodWhenUp ? d.trend === "up" : d.trend === "down", comparisonLabel: "vs mois précédent" } : {};
  };

  return (
    <div className="flex flex-col gap-6 print:gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <SegmentedControl options={MONTH_OPTIONS} value={String(months)} onChange={(value: string) => onMonthsChange(Number(value))} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" disabled={!hasData} onClick={() => exportCsv(series, `cho9chmen-rapport-${current?.month ?? "mensuel"}.csv`, scope === "platform")}>
            <Download className="size-4" />
            Exporter CSV
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="size-4" />
            Imprimer / PDF
          </Button>
        </div>
      </div>

      {current ? (
        <div>
          <p className="mb-3 text-label capitalize text-foreground-secondary">{monthLabel(current.month, true)} · mois en cours</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KPICard title="Pages sensibles vérifiées" value={number(current.checks)} {...kpi(current.checks, previous?.checks)} />
            <KPICard title="Saisies bloquées" value={number(current.blocks)} {...kpi(current.blocks, previous?.blocks, false)} />
            <KPICard title="Avertissements" value={number(current.warnings)} {...kpi(current.warnings, previous?.warnings, false)} />
            <KPICard title="Taux de blocage" value={`${rate(current.blocks, current.checks)} %`} />
            <KPICard title="« Continuer quand même »" value={number(current.overrides)} {...kpi(current.overrides, previous?.overrides, false)} />
            <KPICard title="Analyses IA" value={number(current.ai_calls)} {...kpi(current.ai_calls, previous?.ai_calls)} />
            <KPICard title="Temps de décision moyen" value={`${number(current.average_latency_ms)} ms`} />
            {scope === "platform" ? (
              <KPICard title="Entreprises actives" value={number(current.companies)} {...kpi(current.companies, previous?.companies)} />
            ) : (
              <KPICard title="Jours avec activité" value={`${current.active_days}`} />
            )}
            {extraKpis}
          </div>
        </div>
      ) : null}

      {!hasData ? (
        <EmptyState
          icon={<FileBarChart className="size-7 text-primary" />}
          title="Pas encore d'activité sur la période"
          description="Le rapport se remplit dès que l'extension vérifie des pages qui demandent un mot de passe, un code ou une carte."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <SectionCard className="xl:col-span-2" title="Activité par mois" description={`${number(totals.checks)} vérifications, ${number(totals.blocks)} blocages et ${number(totals.warnings)} avertissements sur ${months} mois.`}>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--color-foreground-secondary)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: "var(--color-foreground-secondary)" }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip cursor={{ fill: "var(--color-background-subtle)" }} contentStyle={{ borderRadius: 12, border: "1px solid var(--color-border-subtle)", fontSize: 13 }} />
                    <Legend wrapperStyle={{ fontSize: 13 }} />
                    <Bar dataKey="checks" name="Vérifications" fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="warnings" name="Avertissements" fill="var(--color-warning)" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="blocks" name="Blocages" fill="var(--color-error)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Marques les plus imitées ce mois" description="Noms de marques uniquement, jamais d'adresse visitée.">
              {(current?.top_imitated_brands.length ?? 0) === 0 ? (
                <p className="text-body-sm text-foreground-muted">Aucune imitation détectée ce mois-ci.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {current?.top_imitated_brands.map((brand) => {
                    const max = current.top_imitated_brands[0]?.count || 1;
                    return (
                      <li key={brand.brand} className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-3">
                          <span className="truncate text-body-sm text-foreground">{brand.brand}</span>
                          <span className="text-label text-primary">{number(brand.count)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-background-subtle">
                          <div className="h-full rounded-full bg-error" style={{ width: `${(brand.count / max) * 100}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </SectionCard>
          </div>

          <SectionCard title="Détail par mois">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left">
                <thead>
                  <tr className="border-b border-border-subtle text-label text-foreground-secondary">
                    <th className="py-2 pe-3">Mois</th>
                    <th className="py-2 pe-3 text-end">Vérifications</th>
                    <th className="py-2 pe-3 text-end">Avertissements</th>
                    <th className="py-2 pe-3 text-end">Blocages</th>
                    <th className="py-2 pe-3 text-end">Taux</th>
                    <th className="py-2 pe-3 text-end">Continuer</th>
                    <th className="py-2 pe-3 text-end">IA</th>
                    {scope === "platform" ? <th className="py-2 text-end">Entreprises</th> : <th className="py-2 text-end">Latence</th>}
                  </tr>
                </thead>
                <tbody>
                  {[...series].reverse().map((m) => (
                    <tr key={m.month} className="border-b border-border-subtle text-body-sm last:border-0">
                      <td className="py-2.5 pe-3 capitalize text-foreground">{monthLabel(m.month, true)}</td>
                      <td className="py-2.5 pe-3 text-end text-foreground">{number(m.checks)}</td>
                      <td className="py-2.5 pe-3 text-end text-warning">{number(m.warnings)}</td>
                      <td className="py-2.5 pe-3 text-end font-semibold text-error">{number(m.blocks)}</td>
                      <td className="py-2.5 pe-3 text-end text-foreground-secondary">{rate(m.blocks, m.checks)} %</td>
                      <td className="py-2.5 pe-3 text-end text-foreground-secondary">{number(m.overrides)}</td>
                      <td className="py-2.5 pe-3 text-end text-foreground-secondary">{number(m.ai_calls)}</td>
                      <td className="py-2.5 text-end text-foreground-secondary">
                        {scope === "platform" ? number(m.companies) : `${number(m.average_latency_ms)} ms`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </>
      )}

      <p className="text-caption text-foreground-muted">
        Compteurs agrégés uniquement : aucune adresse visitée, aucun utilisateur, aucun historique de navigation.
      </p>
    </div>
  );
}
