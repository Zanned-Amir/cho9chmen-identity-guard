import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FilterOperator, type PaginateQuery, paginate } from 'nestjs-paginate';
import { Repository } from 'typeorm';
import { setConfirmedFakeDomains } from './confirmed-fakes.store';
import type { ConfirmGuardFeedbackDto, CreateGuardFeedbackDto } from './dto/guard-feedback.dto';
import { ConfirmedFakeDomain } from './entities/confirmed-fake-domain.entity';
import { GuardFeedback } from './entities/guard-feedback.entity';
import { GuardNotifierService } from './guard-notifier.service';

const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;

/** Aggregated "Cho9chmen got this wrong" counters, reviewed by the team in the backoffice. */
@Injectable()
export class GuardFeedbackService implements OnModuleInit {
  private readonly hits = new Map<string, { count: number; since: number }>();

  constructor(
    @InjectRepository(GuardFeedback) private readonly feedback: Repository<GuardFeedback>,
    @InjectRepository(ConfirmedFakeDomain)
    private readonly confirmedFakes: Repository<ConfirmedFakeDomain>,
    private readonly notifier: GuardNotifierService
  ) {}

  async onModuleInit() {
    await this.refreshConfirmedFakeDomains();
  }

  async createGuardFeedback(dto: CreateGuardFeedbackDto, ip: string) {
    this.enforceRateLimit(ip);
    const domain = dto.domain.toLowerCase().replace(/^www\./, '');
    await this.feedback.query(
      `INSERT INTO shield_feedback (domain, choice, verdict_action, count, last_reported_at)
       VALUES ($1, $2, $3, 1, now())
       ON CONFLICT (domain, choice, verdict_action)
       DO UPDATE SET count = shield_feedback.count + 1, last_reported_at = now(), updated_at = now()`,
      [domain, dto.choice, dto.verdict_action]
    );
    if (dto.choice === 'should_block') {
      const reports = await this.feedback.find({ where: { domain, choice: 'should_block' } });
      void this.notifier.notifyFakeReported(
        domain,
        reports.reduce((sum, r) => sum + r.count, 0)
      );
    }
    return { received: true };
  }

  listGuardFeedback(query: PaginateQuery) {
    return paginate(query, this.feedback, {
      sortableColumns: ['count', 'last_reported_at', 'domain'],
      defaultSortBy: [['count', 'DESC']],
      searchableColumns: ['domain'],
      filterableColumns: { choice: [FilterOperator.EQ], verdict_action: [FilterOperator.EQ] },
      maxLimit: 100,
    });
  }

  async deleteGuardFeedback(id: number) {
    const row = await this.feedback.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Feedback not found');
    await this.feedback.remove(row);
    return { id };
  }

  /** "Confirmer : page fausse": the domain joins the blocklist and every report on it is closed. */
  async confirmGuardFeedback(id: number, dto: ConfirmGuardFeedbackDto) {
    const row = await this.feedback.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Feedback not found');
    const reports = await this.feedback.find({
      where: { domain: row.domain, choice: 'should_block' },
    });
    const existing = await this.confirmedFakes.findOne({ where: { domain: row.domain } });
    const saved = await this.confirmedFakes.save(
      this.confirmedFakes.create({
        ...(existing ?? {}),
        domain: row.domain,
        imitated_brand: dto.imitated_brand?.trim() || existing?.imitated_brand || null,
        report_count: reports.reduce((sum, r) => sum + r.count, 0) || row.count,
      })
    );
    await this.feedback.remove(reports.length > 0 ? reports : [row]);
    await this.refreshConfirmedFakeDomains();
    return saved;
  }

  listConfirmedFakeDomains(query: PaginateQuery) {
    return paginate(query, this.confirmedFakes, {
      sortableColumns: ['created_at', 'domain', 'report_count'],
      defaultSortBy: [['created_at', 'DESC']],
      searchableColumns: ['domain', 'imitated_brand'],
      maxLimit: 100,
    });
  }

  /** Unblock: for a confirmation made in error. */
  async deleteConfirmedFakeDomain(id: number) {
    const row = await this.confirmedFakes.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Confirmed domain not found');
    await this.confirmedFakes.remove(row);
    await this.refreshConfirmedFakeDomains();
    return { id };
  }

  private async refreshConfirmedFakeDomains() {
    const rows = await this.confirmedFakes.find({ select: { domain: true, imitated_brand: true } });
    setConfirmedFakeDomains(rows);
  }

  private enforceRateLimit(ip: string) {
    const now = Date.now();
    const entry = this.hits.get(ip);
    if (!entry || now - entry.since > RATE_WINDOW_MS) {
      this.hits.set(ip, { count: 1, since: now });
      return;
    }
    entry.count += 1;
    if (entry.count > RATE_LIMIT)
      throw new HttpException('Too many reports', HttpStatus.TOO_MANY_REQUESTS);
  }
}
