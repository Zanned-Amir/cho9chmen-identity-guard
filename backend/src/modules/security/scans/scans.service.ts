import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { FilterOperator, type PaginateQuery, paginate } from 'nestjs-paginate';
import { IsNull, Repository, type SelectQueryBuilder } from 'typeorm';
import { AiAnalyzerService } from '../analysis/ai-analyzer.service';
import { type HeuristicResult, HeuristicsService } from '../analysis/heuristics.service';
import {
  MANIPULATION_TECHNIQUE,
  type ManipulationTechnique,
  SCAN_CHANNEL,
  SCAN_INPUT_TYPE,
  SCAN_VERDICT,
  SECURITY_EVENTS,
  type ScanAnalysis,
  type ScanChannel,
  type ScanSource,
  THREAT_CATEGORY,
} from '../security.types';
import { ThreatIntelService } from '../threat-intel/threat-intel.service';
import { Scan } from './entities/scan.entity';

/** Who a scan belongs to. Exactly one of the three scopes is used for reads. */
export interface ScanOwner {
  source: ScanSource;
  user_id: number | null;
  organization_id: number | null;
  api_key_id?: string | null;
}

export interface ScanInput {
  content: string | null;
  image?: {
    data: string;
    media_type: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';
  } | null;
  channel?: ScanChannel;
  sender?: string | null;
  language?: string;
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  fr: 'French',
  ar: 'Modern Standard Arabic',
  aeb: 'Tunisian Derja in Latin script',
};

@Injectable()
export class ScansService {
  constructor(
    @InjectRepository(Scan) private readonly scans: Repository<Scan>,
    private readonly heuristics: HeuristicsService,
    private readonly ai: AiAnalyzerService,
    private readonly threatIntel: ThreatIntelService,
    private readonly events: EventEmitter2
  ) {}

  async createScan(owner: ScanOwner, input: ScanInput): Promise<Scan> {
    if (!input.content?.trim() && !input.image) {
      throw new BadRequestException('Provide content or a screenshot to scan');
    }
    const channel = input.channel ?? SCAN_CHANNEL.OTHER;
    const content = input.content?.trim() || null;

    let rules = this.heuristics.analyzeContent(content ?? '', input.sender);
    const known = await this.threatIntel.findKnownThreatIndicators(rules.indicators);

    const ai = await this.ai.analyzeContent({
      content,
      image: input.image,
      channel,
      sender: input.sender,
      reply_language: LANGUAGE_NAMES[input.language ?? 'en'] ?? 'English',
      heuristics: rules,
      known_indicators: known.map((k) => k.value),
    });

    // A screenshot only reveals its links once the model has read it.
    const scannedText = content ?? ai?.extracted_text ?? null;
    if (!content && scannedText) {
      rules = this.heuristics.analyzeContent(scannedText, input.sender);
      known.push(...(await this.threatIntel.findKnownThreatIndicators(rules.indicators)));
    }

    const analysis = this.applyCommunityIntel(ai ?? this.analysisFromRules(rules), known.length);

    const scan = await this.scans.save(
      this.scans.create({
        user_id: owner.user_id,
        organization_id: owner.organization_id,
        api_key_id: owner.api_key_id ?? null,
        source: owner.source,
        channel,
        input_type: input.image
          ? SCAN_INPUT_TYPE.IMAGE
          : rules.indicators.length > 0 && scannedText && scannedText.split(/\s+/).length <= 2
            ? SCAN_INPUT_TYPE.URL
            : SCAN_INPUT_TYPE.TEXT,
        content: scannedText,
        sender: input.sender ?? null,
        verdict: analysis.verdict,
        risk_score: analysis.risk_score,
        category: analysis.category,
        techniques: analysis.techniques,
        impersonated_brand: analysis.impersonated_brand ?? rules.suspected_brand,
        summary: analysis.summary.slice(0, 300),
        explanation: analysis.explanation,
        red_flags: analysis.red_flags,
        advice: analysis.advice,
        indicators: rules.indicators,
        heuristic_signals: rules.signals,
        language: analysis.language,
        ai_analyzed: ai !== null,
      })
    );

    await this.threatIntel.recordThreatIndicators(rules.indicators, {
      verdict: scan.verdict,
      category: scan.category,
      impersonated_brand: scan.impersonated_brand,
    });
    this.events.emit(SECURITY_EVENTS.SCAN_COMPLETED, scan);
    return scan;
  }

  listScans(owner: ScanOwner | null, query: PaginateQuery) {
    return paginate(query, this.scans, {
      sortableColumns: ['id', 'created_at', 'risk_score'],
      defaultSortBy: [['id', 'DESC']],
      searchableColumns: ['content', 'sender', 'impersonated_brand', 'summary'],
      filterableColumns: {
        verdict: [FilterOperator.EQ, FilterOperator.IN],
        category: [FilterOperator.EQ, FilterOperator.IN],
        channel: [FilterOperator.EQ, FilterOperator.IN],
        source: [FilterOperator.EQ, FilterOperator.IN],
        reported: [FilterOperator.EQ],
        created_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
      },
      where: owner ? this.ownerWhere(owner) : undefined,
      maxLimit: 100,
    });
  }

  async getScan(owner: ScanOwner | null, id: number): Promise<Scan> {
    const scan = await this.scans.findOne({
      where: { id, ...(owner ? this.ownerWhere(owner) : {}) },
    });
    if (!scan) throw new NotFoundException('Scan not found');
    return scan;
  }

  async reportScan(owner: ScanOwner, id: number): Promise<Scan> {
    const scan = await this.getScan(owner, id);
    if (scan.reported) return scan;
    scan.reported = true;
    await this.threatIntel.reportThreatIndicators(scan.indicators);
    if (scan.verdict === SCAN_VERDICT.SAFE) {
      // A user saying "this is a scam" about a safe verdict still seeds the feed.
      await this.threatIntel.recordThreatIndicators(scan.indicators, {
        verdict: SCAN_VERDICT.SUSPICIOUS,
        category: scan.category,
        impersonated_brand: scan.impersonated_brand,
        reported: true,
      });
    }
    return this.scans.save(scan);
  }

  async updateScanFeedback(owner: ScanOwner, id: number, feedback: 'correct' | 'wrong') {
    const scan = await this.getScan(owner, id);
    scan.user_feedback = feedback;
    return this.scans.save(scan);
  }

  /** Dashboard aggregates over the last `days`, scoped to an organization or global. */
  async getScanStats(
    scope: { organization_id?: number | null; user_id?: number | null },
    days = 30
  ) {
    const since = new Date(Date.now() - days * 86_400_000);
    const base = () => {
      const qb = this.scans.createQueryBuilder('s').where('s.created_at >= :since', { since });
      if (scope.organization_id)
        qb.andWhere('s.organization_id = :org', { org: scope.organization_id });
      if (scope.user_id) qb.andWhere('s.user_id = :uid', { uid: scope.user_id });
      return qb;
    };
    const countBy = async (qb: SelectQueryBuilder<Scan>, expr: string) =>
      await qb
        .select(expr, 'key')
        .addSelect('COUNT(*)::int', 'count')
        .groupBy('key')
        .orderBy('count', 'DESC')
        .getRawMany<{ key: string; count: number }>();

    const [byVerdict, byCategory, byChannel, byBrand, perDay, techniques, avg] = await Promise.all([
      countBy(base(), 's.verdict'),
      countBy(base().andWhere('s.verdict != :safe', { safe: SCAN_VERDICT.SAFE }), 's.category'),
      countBy(base(), 's.channel'),
      countBy(base().andWhere('s.impersonated_brand IS NOT NULL'), 's.impersonated_brand'),
      base()
        .select(`to_char(date_trunc('day', s.created_at), 'YYYY-MM-DD')`, 'day')
        .addSelect('COUNT(*)::int', 'total')
        .addSelect(`COUNT(*) FILTER (WHERE s.verdict = 'scam')::int`, 'scam')
        .addSelect(`COUNT(*) FILTER (WHERE s.verdict = 'suspicious')::int`, 'suspicious')
        .groupBy('day')
        .orderBy('day', 'ASC')
        .getRawMany(),
      this.scans.query(
        `SELECT t.technique AS key, COUNT(*)::int AS count
           FROM security_scans s, jsonb_array_elements_text(s.techniques) AS t(technique)
          WHERE s.created_at >= $1
            AND ($2::bigint IS NULL OR s.organization_id = $2)
            AND ($3::bigint IS NULL OR s.user_id = $3)
          GROUP BY t.technique ORDER BY count DESC`,
        [since, scope.organization_id ?? null, scope.user_id ?? null]
      ) as Promise<{ key: string; count: number }[]>,
      base().select('COALESCE(AVG(s.risk_score), 0)::float', 'avg').getRawOne<{ avg: number }>(),
    ]);

    const total = byVerdict.reduce((sum, r) => sum + r.count, 0);
    const threats = byVerdict
      .filter((r) => r.key !== SCAN_VERDICT.SAFE)
      .reduce((sum, r) => sum + r.count, 0);

    return {
      days,
      total_scans: total,
      threats_detected: threats,
      average_risk: Math.round(avg?.avg ?? 0),
      by_verdict: byVerdict,
      by_category: byCategory,
      by_channel: byChannel,
      by_technique: techniques,
      top_impersonated_brands: byBrand.slice(0, 8),
      per_day: perDay,
      top_indicators:
        scope.organization_id || scope.user_id
          ? undefined
          : await this.threatIntel.topThreatIndicators(10),
    };
  }

  private ownerWhere(owner: ScanOwner) {
    if (owner.organization_id) return { organization_id: owner.organization_id };
    if (owner.api_key_id) return { api_key_id: owner.api_key_id };
    return { user_id: owner.user_id ?? -1, organization_id: IsNull() };
  }

  /** Indicators other users already flagged push the verdict up, never down. */
  private applyCommunityIntel(analysis: ScanAnalysis, knownCount: number): ScanAnalysis {
    if (knownCount === 0) return analysis;
    const flag = {
      excerpt: '',
      reason: `${knownCount} link(s) or number(s) here were already reported as scams by the community.`,
    };
    return {
      ...analysis,
      risk_score: Math.max(analysis.risk_score, 85),
      verdict: SCAN_VERDICT.SCAM,
      red_flags: [...analysis.red_flags, flag],
    };
  }

  /** Fallback verdict when the AI is not configured or unavailable. */
  private analysisFromRules(rules: HeuristicResult): ScanAnalysis {
    const verdict =
      rules.score >= 50
        ? SCAN_VERDICT.SCAM
        : rules.score >= 20
          ? SCAN_VERDICT.SUSPICIOUS
          : SCAN_VERDICT.SAFE;
    const has = (code: string) => rules.signals.some((s) => s.code === code);

    const techniques: ManipulationTechnique[] = [];
    if (has('urgency_language')) techniques.push(MANIPULATION_TECHNIQUE.URGENCY);
    if (has('money_lure')) techniques.push(MANIPULATION_TECHNIQUE.GREED);
    if (has('brand_lookalike') || has('brand_off_domain'))
      techniques.push(MANIPULATION_TECHNIQUE.AUTHORITY);

    return {
      verdict,
      risk_score: rules.score,
      category:
        verdict === SCAN_VERDICT.SAFE
          ? THREAT_CATEGORY.NONE
          : rules.suspected_brand
            ? THREAT_CATEGORY.IMPERSONATION
            : THREAT_CATEGORY.PHISHING,
      techniques,
      impersonated_brand: rules.suspected_brand,
      summary:
        verdict === SCAN_VERDICT.SAFE
          ? 'No common scam signals found.'
          : `${rules.signals.length} warning sign(s) found: treat this message with caution.`,
      explanation:
        rules.signals.length > 0
          ? `Automatic checks found: ${rules.signals.map((s) => s.label.toLowerCase()).join(', ')}.`
          : 'Automatic checks found nothing unusual. This does not guarantee the message is safe.',
      red_flags: rules.signals
        .filter((s) => s.excerpt)
        .map((s) => ({ excerpt: s.excerpt as string, reason: s.label })),
      advice:
        verdict === SCAN_VERDICT.SAFE
          ? ['If something still feels wrong, contact the sender through an official channel.']
          : [
              'Do not click links or share codes, passwords or card details.',
              'Contact the organization through its official website or phone number.',
              'Report and delete the message.',
            ],
      language: 'en',
      extracted_text: null,
    };
  }
}
