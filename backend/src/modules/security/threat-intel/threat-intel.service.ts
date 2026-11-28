import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FilterOperator, type PaginateQuery, paginate } from 'nestjs-paginate';
import { In, MoreThanOrEqual, Repository } from 'typeorm';
import {
  type ExtractedIndicator,
  INDICATOR_TYPE,
  SCAN_VERDICT,
  type ScanVerdict,
  type ThreatCategory,
} from '../security.types';
import { ThreatIndicator } from './entities/threat-indicator.entity';

const VERDICT_RANK: Record<ScanVerdict, number> = { safe: 0, suspicious: 1, scam: 2 };

@Injectable()
export class ThreatIntelService {
  constructor(
    @InjectRepository(ThreatIndicator)
    private readonly indicators: Repository<ThreatIndicator>
  ) {}

  /** Values among these that the community already flagged as malicious. */
  async findKnownThreatIndicators(items: ExtractedIndicator[]): Promise<ThreatIndicator[]> {
    const lookups = items.filter((i) => i.type !== INDICATOR_TYPE.URL);
    if (lookups.length === 0) return [];
    const found = await this.indicators.find({
      where: { value: In(lookups.map((i) => i.value)), hits: MoreThanOrEqual(1) },
    });
    return found.filter((f) => f.confirmed !== false && f.verdict !== SCAN_VERDICT.SAFE);
  }

  /** Folds a scan's indicators into the shared feed. Safe scans are not recorded. */
  async recordThreatIndicators(
    items: ExtractedIndicator[],
    meta: {
      verdict: ScanVerdict;
      category: ThreatCategory;
      impersonated_brand: string | null;
      reported?: boolean;
    }
  ): Promise<void> {
    if (meta.verdict === SCAN_VERDICT.SAFE) return;
    const now = new Date();

    for (const item of items) {
      const existing = await this.indicators.findOne({
        where: { type: item.type, value: item.value },
      });
      if (existing) {
        existing.hits += 1;
        if (meta.reported) existing.reports += 1;
        existing.last_seen_at = now;
        if (VERDICT_RANK[meta.verdict] > VERDICT_RANK[existing.verdict])
          existing.verdict = meta.verdict;
        existing.category = existing.category ?? meta.category;
        existing.impersonated_brand = existing.impersonated_brand ?? meta.impersonated_brand;
        await this.indicators.save(existing);
      } else {
        await this.indicators.save(
          this.indicators.create({
            type: item.type,
            value: item.value.slice(0, 512),
            verdict: meta.verdict,
            category: meta.category,
            impersonated_brand: meta.impersonated_brand,
            hits: 1,
            reports: meta.reported ? 1 : 0,
            first_seen_at: now,
            last_seen_at: now,
          })
        );
      }
    }
  }

  async reportThreatIndicators(items: ExtractedIndicator[]): Promise<void> {
    for (const item of items) {
      await this.indicators.increment({ type: item.type, value: item.value }, 'reports', 1);
    }
  }

  listThreatIndicators(query: PaginateQuery) {
    return paginate(query, this.indicators, {
      sortableColumns: ['id', 'hits', 'reports', 'last_seen_at', 'first_seen_at'],
      defaultSortBy: [['hits', 'DESC']],
      searchableColumns: ['value', 'impersonated_brand'],
      filterableColumns: {
        type: [FilterOperator.EQ, FilterOperator.IN],
        verdict: [FilterOperator.EQ, FilterOperator.IN],
        category: [FilterOperator.EQ, FilterOperator.IN],
        confirmed: [FilterOperator.EQ, FilterOperator.NULL],
      },
      maxLimit: 100,
    });
  }

  async checkThreatIndicator(value: string) {
    const normalized = value.trim().toLowerCase();
    const match = await this.indicators.findOne({ where: { value: normalized } });
    return {
      value: normalized,
      known: !!match && match.confirmed !== false,
      indicator: match ?? null,
    };
  }

  async confirmThreatIndicator(id: number, confirmed: boolean) {
    const indicator = await this.indicators.findOne({ where: { id } });
    if (!indicator) throw new NotFoundException('Indicator not found');
    indicator.confirmed = confirmed;
    return this.indicators.save(indicator);
  }

  topThreatIndicators(limit = 10) {
    return this.indicators.find({
      where: { type: In([INDICATOR_TYPE.DOMAIN, INDICATOR_TYPE.PHONE]) },
      order: { hits: 'DESC' },
      take: limit,
    });
  }
}
