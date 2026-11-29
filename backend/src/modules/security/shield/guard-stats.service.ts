import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GuardDailyStat } from './entities/guard-daily-stat.entity';

export interface GuardCheckRecord {
  organization_id: number | null;
  action: 'allow' | 'warn' | 'block';
  ai_called: boolean;
  latency_ms: number;
  imitated_brand: string | null;
}

interface MonthRow {
  month: string;
  checks: number;
  warnings: number;
  blocks: number;
  ai_calls: number;
  overrides: number;
  total_latency_ms: string;
  companies: number;
  active_days: number;
}

interface DayRow {
  day: string;
  checks: number;
  warnings: number;
  blocks: number;
  ai_calls: number;
  overrides: number;
  total_latency_ms: string;
}

/** Daily counters only: never a URL, a user or a browsing trail. */
@Injectable()
export class GuardStatsService {
  private readonly logger = new Logger(GuardStatsService.name);

  constructor(
    @InjectRepository(GuardDailyStat) private readonly stats: Repository<GuardDailyStat>
  ) {}

  async recordGuardCheck(record: GuardCheckRecord) {
    const brand = record.action === 'allow' ? null : record.imitated_brand;
    try {
      await this.stats.query(
        `INSERT INTO shield_daily_stats (day, organization_id, checks, warnings, blocks, ai_calls, total_latency_ms, imitated_brands)
         VALUES (CURRENT_DATE, $1, 1, $2, $3, $4, $5,
                 CASE WHEN $6::text IS NULL THEN '{}'::jsonb ELSE jsonb_build_object($6::text, 1) END)
         ON CONFLICT (day, organization_id) DO UPDATE SET
           checks = shield_daily_stats.checks + 1,
           warnings = shield_daily_stats.warnings + EXCLUDED.warnings,
           blocks = shield_daily_stats.blocks + EXCLUDED.blocks,
           ai_calls = shield_daily_stats.ai_calls + EXCLUDED.ai_calls,
           total_latency_ms = shield_daily_stats.total_latency_ms + EXCLUDED.total_latency_ms,
           imitated_brands = CASE WHEN $6::text IS NULL THEN shield_daily_stats.imitated_brands
             ELSE jsonb_set(shield_daily_stats.imitated_brands, ARRAY[$6::text],
               to_jsonb(COALESCE((shield_daily_stats.imitated_brands->>$6::text)::int, 0) + 1)) END`,
        [
          record.organization_id ?? 0,
          record.action === 'warn' ? 1 : 0,
          record.action === 'block' ? 1 : 0,
          record.ai_called ? 1 : 0,
          Math.round(record.latency_ms),
          brand,
        ]
      );
    } catch (error) {
      // Counters must never break protection.
      this.logger.warn(`Could not record guard stats: ${(error as Error).message}`);
    }
  }

  /** "Continue anyway" tap: one more in today's company counter, nothing else. */
  async recordGuardOverride(organizationId: number | null) {
    try {
      await this.stats.query(
        `INSERT INTO shield_daily_stats (day, organization_id, overrides)
         VALUES (CURRENT_DATE, $1, 1)
         ON CONFLICT (day, organization_id) DO UPDATE SET overrides = shield_daily_stats.overrides + 1`,
        [organizationId ?? 0]
      );
    } catch (error) {
      this.logger.warn(`Could not record override: ${(error as Error).message}`);
    }
    return { received: true };
  }

  /** Totals and per-day series; scoped to one company, or the whole platform. */
  async getGuardStats(scope: { organization_id?: number }, days = 30) {
    const params = [days, scope.organization_id ?? null];
    const where =
      's.day >= CURRENT_DATE - ($1::int - 1) AND ($2::bigint IS NULL OR s.organization_id = $2)';

    const [rows, brands]: [DayRow[], { brand: string; count: number }[]] = await Promise.all([
      this.stats.query(
        `SELECT to_char(s.day, 'YYYY-MM-DD') AS day,
                SUM(s.checks)::int AS checks, SUM(s.warnings)::int AS warnings, SUM(s.blocks)::int AS blocks,
                SUM(s.ai_calls)::int AS ai_calls, SUM(s.overrides)::int AS overrides, SUM(s.total_latency_ms)::bigint AS total_latency_ms
           FROM shield_daily_stats s
          WHERE ${where}
          GROUP BY s.day ORDER BY s.day ASC`,
        params
      ),
      this.stats.query(
        `SELECT b.key AS brand, SUM(b.value::int)::int AS count
           FROM shield_daily_stats s, jsonb_each_text(s.imitated_brands) b
          WHERE ${where}
          GROUP BY b.key ORDER BY count DESC LIMIT 8`,
        params
      ),
    ]);

    const sum = (key: keyof Omit<DayRow, 'day'>) =>
      rows.reduce((total, r) => total + Number(r[key]), 0);
    const checks = sum('checks');

    return {
      days,
      totals: {
        checks,
        warnings: sum('warnings'),
        blocks: sum('blocks'),
        ai_calls: sum('ai_calls'),
        overrides: sum('overrides'),
        average_latency_ms: checks ? Math.round(sum('total_latency_ms') / checks) : 0,
      },
      per_day: rows.map((r) => ({
        day: r.day,
        checks: r.checks,
        warnings: r.warnings,
        blocks: r.blocks,
        ai_calls: r.ai_calls,
      })),
      top_imitated_brands: brands,
    };
  }

  /** Month-by-month totals (counts only) for the monthly report; company or whole platform. */
  async getGuardMonthlyReport(scope: { organization_id?: number }, months = 6) {
    const params = [months, scope.organization_id ?? null];
    const where =
      "s.day >= date_trunc('month', CURRENT_DATE) - make_interval(months => $1::int - 1) AND ($2::bigint IS NULL OR s.organization_id = $2)";

    const [rows, brands]: [MonthRow[], { month: string; brand: string; count: number }[]] =
      await Promise.all([
        this.stats.query(
          `SELECT to_char(date_trunc('month', s.day), 'YYYY-MM') AS month,
                  SUM(s.checks)::int AS checks, SUM(s.warnings)::int AS warnings, SUM(s.blocks)::int AS blocks,
                  SUM(s.ai_calls)::int AS ai_calls, SUM(s.overrides)::int AS overrides,
                  SUM(s.total_latency_ms)::bigint AS total_latency_ms,
                  COUNT(DISTINCT s.organization_id) FILTER (WHERE s.organization_id <> 0)::int AS companies,
                  COUNT(DISTINCT s.day)::int AS active_days
             FROM shield_daily_stats s
            WHERE ${where}
            GROUP BY 1 ORDER BY 1 ASC`,
          params
        ),
        this.stats.query(
          `SELECT to_char(date_trunc('month', s.day), 'YYYY-MM') AS month, b.key AS brand, SUM(b.value::int)::int AS count
             FROM shield_daily_stats s, jsonb_each_text(s.imitated_brands) b
            WHERE ${where}
            GROUP BY 1, 2 ORDER BY 1 DESC, count DESC`,
          params
        ),
      ]);

    // Every month of the window, even empty ones, so charts don't skip.
    const now = new Date();
    const byMonth = new Map(rows.map((r) => [r.month, r]));
    const series = Array.from({ length: months }, (_, i) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1 - i), 1));
      const month = d.toISOString().slice(0, 7);
      const r = byMonth.get(month);
      const checks = Number(r?.checks ?? 0);
      const blocks = Number(r?.blocks ?? 0);
      const warnings = Number(r?.warnings ?? 0);
      return {
        month,
        checks,
        warnings,
        blocks,
        ai_calls: Number(r?.ai_calls ?? 0),
        overrides: Number(r?.overrides ?? 0),
        companies: Number(r?.companies ?? 0),
        active_days: Number(r?.active_days ?? 0),
        average_latency_ms: checks ? Math.round(Number(r?.total_latency_ms ?? 0) / checks) : 0,
        top_imitated_brands: brands
          .filter((b) => b.month === month)
          .slice(0, 5)
          .map(({ brand, count }) => ({ brand, count })),
      };
    });
    return { months, series };
  }
}
