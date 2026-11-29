import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  type OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FilterOperator, type PaginateQuery, paginate } from 'nestjs-paginate';
import type { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { Repository } from 'typeorm';
import { DEFAULT_PROTECTED_BRANDS, setProtectedBrands } from '../analysis/heuristics.service';
import { findGuardDevice, reportGuardDeviceSeen } from './device-tokens.store';
import type {
  ConnectOrganizationAiKeyDto,
  CreateProtectedBrandDto,
  UpdateGuardPolicyDto,
  UpdateOrganizationGuardSettingsDto,
  UpdateProtectedBrandDto,
} from './dto/shield-admin.dto';
import { GuardPolicy } from './entities/guard-policy.entity';
import { OrganizationGuardSettings } from './entities/organization-guard-settings.entity';
import { ProtectedBrand } from './entities/protected-brand.entity';
import { GuardKeyVaultService } from './guard-key-vault.service';
import { GuardNotifierService } from './guard-notifier.service';
import { PageAnalyzerService } from './page-analyzer.service';

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Approved domains the company still lists (removing a domain also withdraws its approval). */
const approvedDomainsOf = (
  o: Pick<OrganizationGuardSettings, 'login_domains' | 'approved_login_domains'>
) => (o.approved_login_domains ?? []).filter((d) => o.login_domains.includes(d));

const newEnrollmentCode = () => randomBytes(5).toString('hex').toUpperCase();

/**
 * Everything that configures the guard: the brand registry, the platform
 * policy and each company's settings. Keeps the rule engine's in-memory
 * brand list in sync with the database.
 */
@Injectable()
export class GuardConfigService implements OnModuleInit {
  private policy: GuardPolicy | null = null;
  /** Company name (as registered in the rule engine) → company, for imitation alerts. */
  private readonly orgByBrandName = new Map<
    string,
    { organization_id: number; login_domains: string[] }
  >();
  private readonly orgById = new Map<
    number,
    OrganizationGuardSettings & { organization_name: string }
  >();
  private readonly orgByCode = new Map<
    string,
    OrganizationGuardSettings & { organization_name: string }
  >();

  constructor(
    @InjectRepository(ProtectedBrand) private readonly brands: Repository<ProtectedBrand>,
    @InjectRepository(GuardPolicy) private readonly policies: Repository<GuardPolicy>,
    @InjectRepository(OrganizationGuardSettings)
    private readonly orgSettings: Repository<OrganizationGuardSettings>,
    private readonly vault: GuardKeyVaultService,
    private readonly pageAnalyzer: PageAnalyzerService,
    private readonly notifier: GuardNotifierService
  ) {}

  async onModuleInit() {
    const existing = new Set(
      (await this.brands.find({ select: { slug: true } })).map((b) => b.slug)
    );
    // First run seeds everything; later runs only add missing fictional demo brands.
    const missing = DEFAULT_PROTECTED_BRANDS.filter(
      (b) => !existing.has(slugify(b.name)) && (existing.size === 0 || b.name.includes('DEMO'))
    );
    if (missing.length > 0) {
      await this.brands.save(
        missing.map((b) =>
          this.brands.create({
            name: b.name,
            slug: slugify(b.name),
            keywords: b.keywords,
            official_domains: b.domains,
            verified: true,
            is_demo: b.name.includes('DEMO'),
          })
        )
      );
    }
    await this.refreshProtectedBrands();
  }

  // ---------------------------------------------------------------- brands

  listProtectedBrands(query: PaginateQuery) {
    return paginate(query, this.brands, {
      sortableColumns: ['id', 'name', 'created_at'],
      defaultSortBy: [['name', 'ASC']],
      searchableColumns: ['name', 'category'],
      filterableColumns: {
        verified: [FilterOperator.EQ],
        is_active: [FilterOperator.EQ],
        is_demo: [FilterOperator.EQ],
        category: [FilterOperator.EQ],
      },
      maxLimit: 100,
    });
  }

  async getProtectedBrand(id: number) {
    const brand = await this.brands.findOne({ where: { id } });
    if (!brand) throw new NotFoundException('Brand not found');
    return brand;
  }

  async createProtectedBrand(dto: CreateProtectedBrandDto) {
    const brand = await this.brands.save(
      this.brands.create({
        ...dto,
        slug: slugify(dto.name),
        keywords: dto.keywords.map((k) => k.toLowerCase().trim()).filter(Boolean),
        official_domains: dto.official_domains.map((d) => d.toLowerCase().trim()),
      })
    );
    await this.refreshProtectedBrands();
    return brand;
  }

  async updateProtectedBrand(id: number, dto: UpdateProtectedBrandDto) {
    const brand = await this.getProtectedBrand(id);
    Object.assign(brand, dto);
    if (dto.name) brand.slug = slugify(dto.name);
    if (dto.keywords)
      brand.keywords = dto.keywords.map((k) => k.toLowerCase().trim()).filter(Boolean);
    if (dto.official_domains)
      brand.official_domains = dto.official_domains.map((d) => d.toLowerCase().trim());
    const saved = await this.brands.save(brand);
    await this.refreshProtectedBrands();
    return saved;
  }

  async deleteProtectedBrand(id: number) {
    const brand = await this.getProtectedBrand(id);
    await this.brands.remove(brand);
    await this.refreshProtectedBrands();
    return { id };
  }

  /** Official domains only: what the extension and the mobile app need to stay silent on real sites. */
  async listPublicProtectedBrands() {
    const active = await this.brands.find({ where: { is_active: true }, order: { name: 'ASC' } });
    return active.map((b) => ({
      name: b.name,
      official_domains: b.official_domains,
      verified: b.verified,
    }));
  }

  /** Active registry brands + every company's login domains feed the rule engine. */
  async refreshProtectedBrands() {
    const [active, orgs] = await Promise.all([
      this.brands.find({ where: { is_active: true } }),
      this.orgSettings.find({ relations: { organization: true } }),
    ]);
    setProtectedBrands([
      ...active.map((b) => ({ name: b.name, keywords: b.keywords, domains: b.official_domains })),
      // Unapproved company domains never reach the shared registry: anyone could claim any domain.
      ...orgs
        .map((o) => ({ o, domains: approvedDomainsOf(o) }))
        .filter(({ domains }) => domains.length > 0)
        .map(({ o, domains }) => ({
          name: o.organization?.name ?? `Organization ${o.organization_id}`,
          keywords: o.keywords,
          domains,
        })),
    ]);
    this.orgByCode.clear();
    this.orgById.clear();
    this.orgByBrandName.clear();
    for (const o of orgs) {
      const approved = approvedDomainsOf(o);
      if (approved.length > 0) {
        this.orgByBrandName.set(o.organization?.name ?? `Organization ${o.organization_id}`, {
          organization_id: o.organization_id,
          login_domains: approved,
        });
      }
      this.orgById.set(o.organization_id, {
        ...o,
        organization_name: o.organization?.name ?? '',
      });
      this.orgByCode.set(o.enrollment_code, {
        ...o,
        organization_name: o.organization?.name ?? '',
      });
    }
  }

  // ---------------------------------------------------------------- company domain review

  /** Backoffice: companies using the guard and the login domains waiting for review. */
  listOrganizationGuardSettings(query: PaginateQuery) {
    return paginate(query, this.orgSettings, {
      relations: ['organization'],
      select: [
        'id',
        'organization_id',
        'login_domains',
        'approved_login_domains',
        'keywords',
        'mode',
        'allow_override',
        'default_language',
        'ai_key_status',
        'alert_webhook_hint',
        'alert_email',
        'updated_at',
        'organization.id',
        'organization.name',
        'organization.slug',
      ],
      sortableColumns: ['id', 'updated_at'],
      defaultSortBy: [['updated_at', 'DESC']],
      searchableColumns: ['organization.name'],
      maxLimit: 100,
    });
  }

  async approveOrganizationLoginDomains(id: number, domains: string[]) {
    const settings = await this.orgSettings.findOne({
      where: { id },
      relations: { organization: true },
    });
    if (!settings) throw new NotFoundException('Company settings not found');
    const wanted = new Set(domains.map((d) => d.toLowerCase().trim()));
    settings.approved_login_domains = settings.login_domains.filter((d) => wanted.has(d));
    const saved = await this.orgSettings.save(settings);
    await this.refreshProtectedBrands();
    return saved;
  }

  // ---------------------------------------------------------------- policy

  async getGuardPolicy(): Promise<GuardPolicy> {
    if (this.policy) return this.policy;
    let policy = await this.policies.findOne({ where: { id: 1 } });
    if (!policy) policy = await this.policies.save(this.policies.create({ id: 1 }));
    this.policy = policy;
    return policy;
  }

  async updateGuardPolicy(dto: UpdateGuardPolicyDto) {
    const policy = await this.getGuardPolicy();
    Object.assign(policy, dto);
    if (policy.warn_threshold >= policy.block_threshold) {
      policy.warn_threshold = Math.max(1, policy.block_threshold - 1);
    }
    this.policy = await this.policies.save(policy);
    return this.policy;
  }

  // ---------------------------------------------------------------- organizations

  async getOrganizationGuardSettings(org: Organization) {
    const existing = await this.orgSettings.findOne({ where: { organization_id: org.id } });
    if (existing) return existing;
    const created = await this.orgSettings.save(
      this.orgSettings.create({
        organization_id: org.id,
        enrollment_code: newEnrollmentCode(),
        keywords: [org.slug.replace(/-/g, '')].filter((k) => k.length >= 4),
      })
    );
    await this.refreshProtectedBrands();
    return created;
  }

  async updateOrganizationGuardSettings(
    org: Organization,
    dto: UpdateOrganizationGuardSettingsDto
  ) {
    const settings = await this.getOrganizationGuardSettings(org);
    Object.assign(settings, dto);
    const previousDomains = new Set(settings.login_domains);
    if (dto.login_domains) {
      settings.login_domains = dto.login_domains.map((d) => d.toLowerCase().trim());
      settings.approved_login_domains = approvedDomainsOf(settings);
    }
    if (dto.keywords)
      settings.keywords = dto.keywords.map((k) => k.toLowerCase().trim()).filter(Boolean);
    const clean = (list: string[]) => [
      ...new Set(
        list.map((d) =>
          d
            .toLowerCase()
            .trim()
            .replace(/^www\./, '')
        )
      ),
    ];
    if (dto.blocked_domains) settings.blocked_domains = clean(dto.blocked_domains);
    if (dto.trusted_domains) settings.trusted_domains = clean(dto.trusted_domains);
    const conflict = settings.blocked_domains.find((d) => settings.trusted_domains.includes(d));
    if (conflict) throw new BadRequestException(`${conflict} cannot be both blocked and trusted`);
    const saved = await this.orgSettings.save(settings);
    await this.refreshProtectedBrands();
    const added = saved.login_domains.filter(
      (d) => !previousDomains.has(d) && !saved.approved_login_domains.includes(d)
    );
    void this.notifier.notifyDomainsToReview(org.name, added);
    return saved;
  }

  async regenerateEnrollmentCode(org: Organization) {
    const settings = await this.getOrganizationGuardSettings(org);
    settings.enrollment_code = newEnrollmentCode();
    const saved = await this.orgSettings.save(settings);
    await this.refreshProtectedBrands();
    return saved;
  }

  // ---------------------------------------------------------------- company AI key

  /** Checks the key with Anthropic first, then stores it encrypted. The key is never returned. */
  async connectOrganizationAiKey(org: Organization, dto: ConnectOrganizationAiKeyDto) {
    const settings = await this.getOrganizationGuardSettings(org);
    const apiKey = dto.api_key.trim();
    const model = dto.ai_model ?? 'claude-haiku-5-5';
    const check = await this.pageAnalyzer.verifyCompanyAiKey(apiKey, model);
    if (check === 'invalid') {
      throw new BadRequestException(
        'Anthropic a refusé cette clé (invalide, révoquée ou sans crédit).'
      );
    }
    if (check === 'unreachable') {
      throw new ServiceUnavailableException(
        'Impossible de joindre Anthropic pour vérifier la clé. Réessayez.'
      );
    }
    settings.ai_api_key_encrypted = this.vault.encryptSecret(apiKey);
    settings.ai_api_key_hint = `${apiKey.slice(0, 7)}…${apiKey.slice(-4)}`;
    settings.ai_model = model;
    settings.ai_key_status = 'connected';
    settings.ai_key_checked_at = new Date();
    await this.orgSettings.save(settings);
    return this.getOrganizationGuardSettings(org);
  }

  async disconnectOrganizationAiKey(org: Organization) {
    const settings = await this.getOrganizationGuardSettings(org);
    await this.orgSettings.update(settings.id, {
      ai_api_key_encrypted: null,
      ai_api_key_hint: null,
      ai_model: null,
      ai_key_status: null,
      ai_key_checked_at: null,
    });
    return this.getOrganizationGuardSettings(org);
  }

  /** Decrypted key + model for a company's analyses; null → platform key. */
  async findOrganizationAiKey(
    organizationId: number
  ): Promise<{ apiKey: string; model: string } | null> {
    const row = await this.orgSettings
      .createQueryBuilder('s')
      .addSelect('s.ai_api_key_encrypted')
      .where('s.organization_id = :organizationId', { organizationId })
      .getOne();
    if (!row?.ai_api_key_encrypted || row.ai_key_status !== 'connected') return null;
    const apiKey = this.vault.decryptSecret(row.ai_api_key_encrypted);
    return apiKey ? { apiKey, model: row.ai_model ?? 'claude-haiku-5-5' } : null;
  }

  async markOrganizationAiKeyRejected(organizationId: number) {
    await this.orgSettings.update(
      { organization_id: organizationId },
      { ai_key_status: 'rejected', ai_key_checked_at: new Date() }
    );
  }

  /** The company whose own login a verdict says is being imitated, if any. */
  findOrganizationByImitatedBrand(brand: string | null) {
    return brand ? (this.orgByBrandName.get(brand) ?? null) : null;
  }

  /** Company settings for an enrolled extension, or null for personal users. */
  findOrganizationByEnrollmentCode(code: string | undefined | null) {
    if (!code) return null;
    // Personal codes only: a browser connected with a member's code sends its own device token.
    const device = findGuardDevice(code);
    if (!device) return null;
    reportGuardDeviceSeen(device.device_id);
    return this.orgById.get(device.organization_id) ?? null;
  }

  /** The member behind a browser's device token, for alerts meant only for them. */
  findGuardMemberByDeviceToken(token: string | undefined | null) {
    if (!token) return null;
    const device = findGuardDevice(token);
    return device ? { user_id: device.user_id, organization_id: device.organization_id } : null;
  }

  /** What an extension needs after connecting (same shape as enrollGuard). */
  describeOrganizationForEnrollment(organizationId: number) {
    const org = this.orgById.get(organizationId);
    if (!org) throw new NotFoundException('Company protection is not set up');
    return {
      organization_name: org.organization_name,
      mode: org.mode,
      allow_override: org.allow_override,
      default_language: org.default_language,
      login_domains: [...org.login_domains, ...(org.trusted_domains ?? [])],
    };
  }

  organizationNameOf(organizationId: number) {
    return this.orgById.get(organizationId)?.organization_name ?? '';
  }

  enrollGuard(code: string) {
    const org = this.findOrganizationByEnrollmentCode(code);
    if (!org) throw new NotFoundException('Unknown enrollment code');
    return {
      organization_name: org.organization_name,
      mode: org.mode,
      allow_override: org.allow_override,
      default_language: org.default_language,
      login_domains: [...org.login_domains, ...(org.trusted_domains ?? [])],
    };
  }
}
