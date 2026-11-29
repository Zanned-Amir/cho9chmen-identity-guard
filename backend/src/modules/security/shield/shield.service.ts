import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  HeuristicsService,
  findOfficialBrand,
  findProtectedBrandByClaim,
} from '../analysis/heuristics.service';
import { SCAN_VERDICT, type ScanVerdict } from '../security.types';
import { confirmedFakesVersion, findConfirmedFakeDomain } from './confirmed-fakes.store';
import type { AnalyzePageDto } from './dto/analyze-page.dto';
import type { CheckPageDto, GuardLanguage } from './dto/check-page.dto';
import type { GuardPolicy } from './entities/guard-policy.entity';
import { GuardAlertService } from './guard-alert.service';
import { GuardNotifierService } from './guard-notifier.service';
import { GuardConfigService } from './guard-config.service';
import { buildGuardMessage } from './guard-messages';
import { GuardStatsService } from './guard-stats.service';
import { PageAnalyzerService, type PageImpersonation } from './page-analyzer.service';

/** Only signals about the address itself: page titles are too noisy for wording rules. */
const URL_SIGNALS = new Set([
  'url_shortener',
  'ip_url',
  'punycode',
  'risky_tld',
  'complex_domain',
  'brand_lookalike',
  'brand_off_domain',
]);

const RATE_LIMIT = 300;
const AI_RATE_LIMIT = 30;
const OVERRIDE_RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;
const MEMBER_ALERT_INTERVAL_MS = 60 * 60_000;
const CACHE_TTL_MS = 10 * 60_000;
const AI_BLOCK_CONFIDENCE = 70;

export type ShieldAction = 'allow' | 'warn' | 'block';
export type VerdictSource = 'allowlist' | 'rules' | 'ai' | 'rules_fallback';

/** Ablation for eval/: only honoured when GUARD_EVAL_MODE_ENABLED=true. */
export type GuardEvalMode = 'rules' | 'ai' | 'full';
const EVAL_MODES = new Set<string>(['rules', 'ai', 'full']);

export interface ShieldVerdict {
  action: ShieldAction;
  verdict: ScanVerdict;
  risk_score: number;
  domain: string;
  impersonated_brand: string | null;
  official_brand: string | null;
  /** Real domains of the imitated (or matched) brand, for the "go to the real site" button. */
  official_domains: string[];
  reasons: { code: string; label: string }[];
  /** Visual/text clues the AI saw (logo, colours, wording). */
  evidence: string[];
  headline: string | null;
  explanation: string | null;
  source: VerdictSource;
  allow_override: boolean;
  organization_name: string | null;
}

type OrgSettings = ReturnType<GuardConfigService['findOrganizationByEnrollmentCode']>;

/** Registrable part of a domain, good enough for "same site?" (handles .com.tn style suffixes). */
const siteOf = (domain: string) => {
  const parts = domain.split('.');
  const [second = '', tld = ''] = parts.slice(-2);
  const take =
    parts.length > 2 &&
    tld.length === 2 &&
    ['com', 'org', 'gov', 'edu', 'net', 'co'].includes(second)
      ? 3
      : 2;
  return parts.slice(-take).join('.');
};

/**
 * Credential firewall decisions. check-page: allowlist + rules, instant and free.
 * analyze-page: the same, then Claude for unknown credential pages.
 * Visited URLs are never stored (no browsing history); verdicts are cached in memory.
 */
@Injectable()
export class ShieldService {
  private readonly hits = new Map<string, { count: number; since: number }>();
  private readonly memberAlertedAt = new Map<string, number>();
  private readonly overrideHits = new Map<string, { count: number; since: number }>();
  private readonly aiHits = new Map<string, { count: number; since: number }>();
  private readonly cache = new Map<string, { at: number; value: ShieldVerdict }>();
  private readonly evalModeEnabled: boolean;

  constructor(
    private readonly heuristics: HeuristicsService,
    private readonly config: GuardConfigService,
    private readonly stats: GuardStatsService,
    private readonly pageAnalyzer: PageAnalyzerService,
    private readonly alerts: GuardAlertService,
    private readonly notifier: GuardNotifierService,
    configService: ConfigService
  ) {
    this.evalModeEnabled = configService.get<string>('GUARD_EVAL_MODE_ENABLED') === 'true';
  }

  /** Header value → ablation mode, or null outside evaluation runs. */
  resolveGuardEvalMode(value?: string): GuardEvalMode | null {
    if (!this.evalModeEnabled || !value || !EVAL_MODES.has(value)) return null;
    return value as GuardEvalMode;
  }

  /** Rate-limited so a script can't inflate a company's counter cheaply. */
  enforceOverrideRateLimit(ip: string) {
    this.enforceRateLimit(this.overrideHits, ip, OVERRIDE_RATE_LIMIT);
  }

  async checkShieldPage(
    dto: CheckPageDto,
    ip: string,
    enrollmentCode?: string
  ): Promise<ShieldVerdict> {
    this.enforceRateLimit(this.hits, ip, RATE_LIMIT);
    const started = Date.now();

    const org = this.config.findOrganizationByEnrollmentCode(enrollmentCode);
    const domain = this.heuristics.extractDomain(dto.url) ?? '';
    const language = dto.language ?? 'fr';
    const cacheKey = `rules|${confirmedFakesVersion()}|${org?.organization_id ?? 0}|${domain}|${dto.has_credential_field ? 1 : 0}|${language}|${dto.title ?? ''}`;

    const value = await this.fromCache(cacheKey, async () => {
      const policy = await this.config.getGuardPolicy();
      return this.evaluateShieldRules(dto, domain, org, policy, language);
    });

    if (dto.has_credential_field) {
      await this.recordShieldCheck(org, value, false, started, enrollmentCode);
    }
    return value;
  }

  async analyzeShieldPage(
    dto: AnalyzePageDto,
    ip: string,
    enrollmentCode?: string,
    evalMode: GuardEvalMode | null = null
  ): Promise<ShieldVerdict> {
    // Evaluation runs skip rate limits, the cache and the counters.
    if (!evalMode) this.enforceRateLimit(this.hits, ip, RATE_LIMIT);
    const started = Date.now();

    const org = this.config.findOrganizationByEnrollmentCode(enrollmentCode);
    const domain = this.heuristics.extractDomain(dto.url) ?? '';
    const language = dto.language ?? 'fr';
    const policy = await this.config.getGuardPolicy();

    // Rules first: official domains and clear fakes never reach the AI.
    const rules = this.evaluateShieldRules(
      { ...dto, has_credential_field: true },
      domain,
      org,
      policy,
      language,
      dto.form_action_domain
    );
    if (evalMode === 'rules') return rules;
    if (evalMode === 'ai')
      return this.analyzeShieldPageWithAiOnly(dto, domain, org, policy, language);

    if (rules.source === 'allowlist' || rules.action === 'block') {
      if (!evalMode) await this.recordShieldCheck(org, rules, false, started, enrollmentCode);
      return rules;
    }

    const cacheKey = `ai|${confirmedFakesVersion()}|${org?.organization_id ?? 0}|${domain}|${language}`;
    const cached = evalMode ? undefined : this.cache.get(cacheKey);
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
      await this.recordShieldCheck(org, cached.value, false, started, enrollmentCode);
      return cached.value;
    }

    let value: ShieldVerdict;
    let aiCalled = false;
    if (!(await this.canUseAi(policy, org))) {
      value = this.toUnverifiedWarning(rules, language);
    } else {
      if (!evalMode) this.enforceRateLimit(this.aiHits, ip, AI_RATE_LIMIT);
      aiCalled = true;
      const signals = rules.reasons.map((r) => r.label);
      const ai = await this.requestPageAnalysis(dto, domain, signals, language, policy, org);
      if (ai) {
        value = this.combineAiVerdict(rules, ai, org, policy, language);
        if (!evalMode) this.cache.set(cacheKey, { at: Date.now(), value });
      } else {
        // AI down or refused: never silent on a credential page.
        value = this.toUnverifiedWarning(rules, language);
      }
    }

    if (!evalMode) await this.recordShieldCheck(org, value, aiCalled, started, enrollmentCode);
    return value;
  }

  /** Company key (if the company connected one) or the platform key. */
  private async requestPageAnalysis(
    dto: AnalyzePageDto,
    domain: string,
    ruleSignals: string[],
    language: GuardLanguage,
    policy: GuardPolicy,
    org: OrgSettings
  ) {
    const companyKey = org ? await this.config.findOrganizationAiKey(org.organization_id) : null;
    return this.pageAnalyzer.analyzeShieldPage({
      apiKey: companyKey?.apiKey ?? null,
      onCompanyKeyRejected: org
        ? () => void this.config.markOrganizationAiKeyRejected(org.organization_id)
        : undefined,
      domain,
      url: dto.url,
      title: dto.title ?? null,
      visible_text: dto.visible_text ?? null,
      form_action_domain: dto.form_action_domain ?? null,
      field_kinds: dto.field_kinds ?? [],
      rule_signals: ruleSignals,
      screenshot: dto.screenshot_base64
        ? { data: dto.screenshot_base64, media_type: dto.screenshot_media_type ?? 'image/jpeg' }
        : null,
      language,
      model: companyKey?.model ?? policy.ai_model,
    });
  }

  /** AI is usable when the policy allows it and either the company or the platform has a key. */
  private async canUseAi(policy: GuardPolicy, org: OrgSettings) {
    if (!policy.ai_enabled) return false;
    if (this.pageAnalyzer.isEnabled()) return true;
    return org ? (await this.config.findOrganizationAiKey(org.organization_id)) !== null : false;
  }

  /** Ablation "AI only": no allowlist, no rules, no registry check; Claude's own assessment decides. */
  private async analyzeShieldPageWithAiOnly(
    dto: AnalyzePageDto,
    domain: string,
    org: OrgSettings,
    policy: GuardPolicy,
    language: GuardLanguage
  ): Promise<ShieldVerdict> {
    const base: ShieldVerdict = {
      action: 'allow',
      verdict: SCAN_VERDICT.SAFE,
      risk_score: 0,
      domain,
      impersonated_brand: null,
      official_brand: null,
      official_domains: [],
      reasons: [],
      evidence: [],
      headline: null,
      explanation: null,
      source: 'ai',
      allow_override: true,
      organization_name: org?.organization_name ?? null,
    };
    const ai = await this.requestPageAnalysis(dto, domain, [], language, policy, org);
    if (!ai) {
      return {
        ...base,
        action: 'warn',
        verdict: SCAN_VERDICT.SUSPICIOUS,
        source: 'rules_fallback',
        reasons: [{ code: 'ai_unavailable', label: 'AI unavailable' }],
      };
    }
    let action: ShieldAction = 'allow';
    if (ai.assessment === 'impersonation') {
      action = ai.confidence >= AI_BLOCK_CONFIDENCE ? 'block' : 'warn';
    } else if (ai.assessment === 'uncertain' || ai.injection_attempt) {
      action = 'warn';
    }
    return {
      ...base,
      action,
      verdict: this.toScanVerdict(action),
      risk_score: action === 'allow' ? 0 : ai.confidence,
      impersonated_brand: action === 'allow' ? null : ai.claimed_brand,
      evidence: ai.claim_evidence,
      explanation: ai.explanation,
    };
  }

  private evaluateShieldRules(
    dto: CheckPageDto,
    domain: string,
    org: OrgSettings,
    policy: GuardPolicy,
    language: GuardLanguage,
    formActionDomain?: string
  ): ShieldVerdict {
    const allowOverride = org ? org.allow_override : policy.allow_override;
    const base = {
      domain,
      allow_override: allowOverride,
      organization_name: org?.organization_name ?? null,
      evidence: [] as string[],
    };

    const inList = (list: string[] | undefined) =>
      (list ?? []).some((d) => domain === d || domain.endsWith(`.${d}`));

    // Company rule: no credentials on these sites for its staff, whatever the page looks like.
    if (org && inList(org.blocked_domains)) {
      const message = buildGuardMessage('company_blocked', language, {
        brand: org.organization_name || null,
        domain,
        official: null,
      });
      return {
        ...base,
        action: 'block',
        verdict: SCAN_VERDICT.SUSPICIOUS,
        risk_score: 100,
        impersonated_brand: null,
        official_brand: null,
        official_domains: [],
        reasons: [
          {
            code: 'company_blocked_domain',
            label: `${org.organization_name} does not allow credentials on this site`,
          },
        ],
        headline: message.headline,
        explanation: message.explanation,
        source: 'rules',
      };
    }

    // Company rule: partner or internal sites are never interrupted for its staff.
    if (org && inList(org.trusted_domains)) {
      return {
        ...base,
        action: 'allow',
        verdict: SCAN_VERDICT.SAFE,
        risk_score: 0,
        impersonated_brand: null,
        official_brand: org.organization_name,
        official_domains: [],
        reasons: [{ code: 'company_trusted_domain', label: `Trusted by ${org.organization_name}` }],
        headline: null,
        explanation: null,
        source: 'allowlist',
      };
    }

    // A company's own login pages are trusted for its enrolled staff even before our team approves them.
    if (org?.login_domains.some((d) => domain === d || domain.endsWith(`.${d}`))) {
      return {
        ...base,
        action: 'allow',
        verdict: SCAN_VERDICT.SAFE,
        risk_score: 0,
        impersonated_brand: null,
        official_brand: org.organization_name,
        official_domains: org.login_domains,
        reasons: [
          { code: 'company_login_domain', label: `Login page of ${org.organization_name}` },
        ],
        headline: null,
        explanation: null,
        source: 'allowlist',
      };
    }

    const official = findOfficialBrand(domain);
    if (official) {
      return {
        ...base,
        action: 'allow',
        verdict: SCAN_VERDICT.SAFE,
        risk_score: 0,
        impersonated_brand: null,
        official_brand: official,
        official_domains: findProtectedBrandByClaim(official)?.domains ?? [domain],
        reasons: [{ code: 'official_domain', label: `Official domain of ${official}` }],
        headline: null,
        explanation: null,
        source: 'allowlist',
      };
    }

    const confirmedFake = findConfirmedFakeDomain(domain);
    if (confirmedFake) {
      const claimed = confirmedFake.imitated_brand
        ? findProtectedBrandByClaim(confirmedFake.imitated_brand)
        : null;
      const action = this.applyOrganizationMode('block', org);
      const message = buildGuardMessage(action === 'block' ? 'block' : 'warn_rules', language, {
        brand: claimed?.name ?? confirmedFake.imitated_brand,
        domain,
        official: claimed?.domains[0] ?? null,
      });
      return {
        ...base,
        action,
        verdict: this.toScanVerdict(action),
        risk_score: 100,
        impersonated_brand: claimed?.name ?? confirmedFake.imitated_brand,
        official_brand: null,
        official_domains: claimed?.domains ?? [],
        reasons: [
          {
            code: 'confirmed_report',
            label: 'Reported by users and confirmed by the Cho9chmen team',
          },
        ],
        headline: message.headline,
        explanation: message.explanation,
        source: 'rules',
      };
    }

    const rules = this.heuristics.analyzeContent(`${dto.url}\n${dto.title ?? ''}`);
    const reasons = rules.signals
      .filter((s) => URL_SIGNALS.has(s.code))
      .map((s) => ({ code: s.code, label: s.label, weight: s.weight }));

    const formDomain = formActionDomain?.toLowerCase().replace(/^www\./, '');
    if (formDomain && siteOf(formDomain) !== siteOf(domain)) {
      reasons.push({
        code: 'form_posts_elsewhere',
        label: `The form sends your data to ${formDomain}`,
        weight: 20,
      });
    }

    let score = reasons.reduce((sum, r) => sum + r.weight, 0);
    const imitatesBrand = reasons.some(
      (r) => r.code === 'brand_lookalike' || r.code === 'brand_off_domain'
    );
    if (dto.has_credential_field && imitatesBrand) {
      score += 30;
      reasons.push({
        code: 'credential_form_on_lookalike',
        label: `Asks for a password or card on a site imitating ${rules.suspected_brand}`,
        weight: 30,
      });
    }

    const risk_score = Math.min(100, score);
    let action: ShieldAction =
      risk_score >= policy.block_threshold
        ? 'block'
        : risk_score >= policy.warn_threshold
          ? 'warn'
          : 'allow';
    action = this.applyOrganizationMode(action, org);

    const brand = rules.suspected_brand;
    const officialDomains = brand ? (findProtectedBrandByClaim(brand)?.domains ?? []) : [];
    const message =
      action === 'allow'
        ? null
        : buildGuardMessage(action === 'block' ? 'block' : 'warn_rules', language, {
            brand,
            domain,
            official: officialDomains[0] ?? null,
          });

    return {
      ...base,
      action,
      verdict: this.toScanVerdict(action),
      risk_score,
      impersonated_brand: brand,
      official_brand: null,
      official_domains: officialDomains,
      reasons: reasons.map(({ code, label }) => ({ code, label })),
      headline: message?.headline ?? null,
      explanation: message?.explanation ?? null,
      source: 'rules',
    };
  }

  /** Claim-vs-location: the AI names the brand the page claims; the registry says where it really lives. */
  private combineAiVerdict(
    rules: ShieldVerdict,
    ai: PageImpersonation,
    org: OrgSettings,
    policy: GuardPolicy,
    language: GuardLanguage
  ): ShieldVerdict {
    const reasons = [...rules.reasons];
    const claimed = ai.claimed_brand ? findProtectedBrandByClaim(ai.claimed_brand) : null;
    let action: ShieldAction;

    if (claimed) {
      // The allowlist already ran, so this domain is not one of the brand's.
      reasons.push({
        code: 'claim_vs_location',
        label: `Looks like ${claimed.name}, but ${rules.domain} is not one of its domains (${claimed.domains.join(', ')})`,
      });
      action = ai.assessment === 'genuine' || ai.claim_evidence.length === 0 ? 'warn' : 'block';
    } else if (ai.assessment === 'impersonation') {
      action = ai.confidence >= AI_BLOCK_CONFIDENCE ? 'block' : 'warn';
    } else if (ai.assessment === 'uncertain') {
      action = 'warn';
    } else {
      action = rules.action;
    }

    if (ai.injection_attempt) {
      reasons.push({
        code: 'ai_instruction_in_page',
        label: 'The page contains hidden instructions aimed at security checks',
      });
      if (action === 'allow') action = 'warn';
    }
    if (action !== 'allow') {
      for (const element of ai.suspicious_elements.slice(0, 4))
        reasons.push({ code: 'ai_signal', label: element });
    }
    action = this.applyOrganizationMode(action, org);

    const brandName =
      claimed?.name ?? (ai.assessment === 'impersonation' ? ai.claimed_brand : null);
    const officialDomains = claimed?.domains ?? [];
    const template =
      action === 'allow'
        ? null
        : buildGuardMessage(action === 'block' ? 'block' : 'warn_rules', language, {
            brand: brandName,
            domain: rules.domain,
            official: officialDomains[0] ?? null,
          });

    const risk_score =
      action === 'block'
        ? Math.max(rules.risk_score, policy.block_threshold, ai.confidence)
        : action === 'warn'
          ? Math.max(rules.risk_score, policy.warn_threshold)
          : rules.risk_score;

    return {
      ...rules,
      action,
      verdict: this.toScanVerdict(action),
      risk_score: Math.min(100, risk_score),
      impersonated_brand: action === 'allow' ? null : brandName,
      official_domains: officialDomains,
      reasons,
      evidence: action === 'allow' ? [] : ai.claim_evidence.slice(0, 4),
      headline: template?.headline ?? null,
      explanation: action === 'allow' ? null : ai.explanation || template?.explanation || null,
      source: 'ai',
    };
  }

  private toUnverifiedWarning(rules: ShieldVerdict, language: GuardLanguage): ShieldVerdict {
    if (rules.action !== 'allow') return { ...rules, source: 'rules_fallback' };
    const message = buildGuardMessage('warn_unverified', language, {
      brand: null,
      domain: rules.domain,
      official: null,
    });
    return {
      ...rules,
      action: 'warn',
      verdict: SCAN_VERDICT.SUSPICIOUS,
      reasons: [
        ...rules.reasons,
        {
          code: 'unverified_credential_page',
          label: 'Unknown site asking for credentials could not be verified',
        },
      ],
      headline: message.headline,
      explanation: message.explanation,
      source: 'rules_fallback',
    };
  }

  /** A company in "warn" mode never hard-blocks its employees. */
  private applyOrganizationMode(action: ShieldAction, org: OrgSettings): ShieldAction {
    return org?.mode === 'warn' && action === 'block' ? 'warn' : action;
  }

  private toScanVerdict(action: ShieldAction): ScanVerdict {
    return action === 'block'
      ? SCAN_VERDICT.SCAM
      : action === 'warn'
        ? SCAN_VERDICT.SUSPICIOUS
        : SCAN_VERDICT.SAFE;
  }

  private async fromCache(key: string, compute: () => Promise<ShieldVerdict>) {
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.value;
    const value = await compute();
    this.cache.set(key, { at: Date.now(), value });
    return value;
  }

  private recordShieldCheck(
    org: OrgSettings,
    value: ShieldVerdict,
    aiCalled: boolean,
    started: number,
    enrollmentCode?: string
  ) {
    this.alertImitatedCompany(value);
    this.alertProtectedMember(value, enrollmentCode);
    return this.stats.recordGuardCheck({
      organization_id: org?.organization_id ?? null,
      action: value.action,
      ai_called: aiCalled,
      latency_ms: Date.now() - started,
      imitated_brand: value.impersonated_brand,
    });
  }

  /** Tells the member whose own browser stopped the page (at most once per fake domain per hour). */
  private alertProtectedMember(value: ShieldVerdict, enrollmentCode?: string) {
    if (value.action === 'allow') return;
    const member = this.config.findGuardMemberByDeviceToken(enrollmentCode);
    if (!member) return;
    const key = `${member.user_id}|${value.domain}`;
    const now = Date.now();
    if (now - (this.memberAlertedAt.get(key) ?? 0) < MEMBER_ALERT_INTERVAL_MS) return;
    if (this.memberAlertedAt.size > 5000) this.memberAlertedAt.clear();
    this.memberAlertedAt.set(key, now);
    void this.notifier
      .notifyMemberProtected({
        user_id: member.user_id,
        fake_domain: value.domain,
        imitated_brand: value.impersonated_brand ?? null,
        action: value.action === 'block' ? 'block' : 'warn',
      })
      .catch(() => undefined);
  }

  /** Tells the imitated company's security team (fake domain + count, never who hit it). */
  private alertImitatedCompany(value: ShieldVerdict) {
    if (value.action === 'allow') return;
    const company = this.config.findOrganizationByImitatedBrand(value.impersonated_brand);
    if (!company || !value.impersonated_brand) return;
    void this.alerts.recordCompanyImitation(
      company.organization_id,
      value.impersonated_brand,
      value.domain,
      company.login_domains[0] ?? value.official_domains[0] ?? '',
      value.action === 'block' ? 'block' : 'warn'
    );
  }

  private enforceRateLimit(
    store: Map<string, { count: number; since: number }>,
    ip: string,
    limit: number
  ) {
    const now = Date.now();
    const entry = store.get(ip);
    if (!entry || now - entry.since > RATE_WINDOW_MS) {
      store.set(ip, { count: 1, since: now });
      return;
    }
    entry.count += 1;
    if (entry.count > limit) {
      throw new HttpException('Too many checks, slow down', HttpStatus.TOO_MANY_REQUESTS);
    }
  }
}
