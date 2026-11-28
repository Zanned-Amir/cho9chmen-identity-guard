import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FilterOperator, PaginateQuery, paginate } from 'nestjs-paginate';
import { AuthService } from 'src/modules/identity/auth/auth.service';
import { OrganizationService } from 'src/modules/identity/organization/organization.service';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { UsersService } from 'src/modules/identity/users/users.service';
import { DataSource, Repository } from 'typeorm';
import type {
  ApproveGuardCompanyRequestDto,
  CreateGuardCompanyDto,
  CreateGuardCompanyRequestDto,
} from './dto/guard-company-request.dto';
import { GuardCompanyRequest } from './entities/guard-company-request.entity';
import { GuardConfigService } from './guard-config.service';
import { GuardNotifierService } from './guard-notifier.service';

const REQUESTS_PER_HOUR = 5; // per IP

const slugify = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'entreprise';

@Injectable()
export class GuardCompanyRequestService {
  private readonly logger = new Logger(GuardCompanyRequestService.name);
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    @InjectRepository(GuardCompanyRequest)
    private readonly requests: Repository<GuardCompanyRequest>,
    private readonly dataSource: DataSource,
    private readonly users: UsersService,
    private readonly auth: AuthService,
    private readonly organizations: OrganizationService,
    private readonly config: GuardConfigService,
    private readonly notifier: GuardNotifierService
  ) {}

  /** Public form. Same answer whatever happens, so the form can't be used to probe emails. */
  async createGuardCompanyRequest(dto: CreateGuardCompanyRequestDto, ip: string) {
    this.enforceRateLimit(ip);
    if (dto.website) return { received: true }; // honeypot filled: a bot

    const pending = await this.requests.findOne({
      where: { contact_email: dto.contact_email, status: 'pending' },
    });
    if (!pending) {
      const saved = await this.requests.save(
        this.requests.create({
          company_name: dto.company_name,
          contact_name: dto.contact_name,
          contact_email: dto.contact_email,
          contact_phone: dto.contact_phone ?? null,
          employees: dto.employees ?? null,
          login_domain: dto.login_domain ?? null,
          message: dto.message ?? null,
        })
      );
      await this.notifier.notifyCompanyRequest(saved.company_name);
    }
    return { received: true };
  }

  listGuardCompanyRequests(query: PaginateQuery) {
    return paginate(query, this.requests, {
      sortableColumns: ['created_at', 'company_name', 'status'],
      defaultSortBy: [['created_at', 'DESC']],
      searchableColumns: ['company_name', 'contact_email', 'contact_name'],
      filterableColumns: { status: [FilterOperator.EQ] },
      maxLimit: 100,
    });
  }

  /**
   * Creates the company with the contact as owner. A new contact gets an account (verified: the
   * set-password link sent to that address proves it) and that link by email.
   */
  async approveGuardCompanyRequest(id: number, dto: ApproveGuardCompanyRequestDto, ip: string) {
    const request = await this.findPendingRequest(id);
    const name = dto.company_name ?? request.company_name;
    // Before any account exists, so a taken name can't leave an orphan account behind.
    await this.organizations.assertNameAndSlugFree({ name });

    let owner = await this.dataSource
      .getRepository(User)
      .findOne({ where: { email: request.contact_email } });
    const isNewAccount = !owner;
    if (!owner) {
      const runner = this.dataSource.createQueryRunner();
      await runner.connect();
      await runner.startTransaction();
      try {
        const created = await this.users.register(
          {
            email: request.contact_email,
            password: `${randomBytes(18).toString('base64url')}Aa1!`,
            full_name: request.contact_name,
            phone_number: request.contact_phone ?? undefined,
          },
          runner
        );
        await runner.manager.update(User, { id: created.id }, { is_verified: true });
        await runner.commitTransaction();
      } catch (error) {
        await runner.rollbackTransaction();
        throw error;
      } finally {
        await runner.release();
      }
      owner = await this.dataSource
        .getRepository(User)
        .findOneOrFail({ where: { email: request.contact_email } });
    }

    const organization = await this.organizations.createOrganization(
      { name, slug: await this.freeSlug(name), language: 'fr' },
      owner
    );
    if (request.login_domain) {
      await this.config.updateOrganizationGuardSettings(organization, {
        login_domains: [request.login_domain],
      });
    }

    request.status = 'created';
    request.organization_id = organization.id;
    request.company_name = name;
    await this.requests.save(request);

    if (isNewAccount) {
      // The app's own "set a new password" email; a failure here must not undo the company.
      await this.auth
        .forgetPasswordByLink(request.contact_email, ip)
        .catch((error: Error) =>
          this.logger.warn(`Set-password email not sent to request ${id}: ${error.message}`)
        );
    }
    return { organization_id: organization.id, new_account: isNewAccount };
  }

  /** Backoffice: create a company directly. Recorded like a request, then created the same way. */
  async createGuardCompanyFromBackoffice(dto: CreateGuardCompanyDto, ip: string) {
    const request = await this.requests.save(
      this.requests.create({
        company_name: dto.company_name,
        contact_name: dto.contact_name,
        contact_email: dto.contact_email,
        contact_phone: dto.contact_phone ?? null,
        login_domain: dto.login_domain ?? null,
        message: 'Créée depuis le backoffice',
      })
    );
    try {
      return await this.approveGuardCompanyRequest(request.id, {}, ip);
    } catch (error) {
      // Nothing was created: don't leave a pending row behind for a form that failed.
      await this.requests.delete({ id: request.id });
      throw error;
    }
  }

  async rejectGuardCompanyRequest(id: number, reviewNote: string) {
    const request = await this.findPendingRequest(id);
    request.status = 'rejected';
    request.review_note = reviewNote;
    return this.requests.save(request);
  }

  private async findPendingRequest(id: number) {
    const request = await this.requests.findOne({ where: { id } });
    if (!request) throw new NotFoundException('Request not found');
    if (request.status !== 'pending')
      throw new BadRequestException('This request was already handled');
    return request;
  }

  private async freeSlug(name: string) {
    const base = slugify(name);
    for (const slug of [
      base,
      `${base}-${randomBytes(2).toString('hex')}`,
      `${base}-${randomBytes(4).toString('hex')}`,
    ]) {
      try {
        await this.organizations.assertNameAndSlugFree({ slug });
        return slug;
      } catch {
        // taken: try the next one
      }
    }
    throw new BadRequestException('Could not find a free slug for this company');
  }

  private enforceRateLimit(ip: string) {
    const now = Date.now();
    const entry = this.hits.get(ip);
    if (!entry || entry.resetAt < now) {
      this.hits.set(ip, { count: 1, resetAt: now + 60 * 60_000 });
      if (this.hits.size > 10_000) this.hits.clear();
      return;
    }
    entry.count++;
    if (entry.count > REQUESTS_PER_HOUR) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
  }
}
