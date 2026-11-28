import { HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FilterOperator, type PaginateQuery, paginate } from 'nestjs-paginate';
import { Repository } from 'typeorm';
import type { CreateGuardFeedbackDto } from './dto/guard-feedback.dto';
import { GuardFeedback } from './entities/guard-feedback.entity';

const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;

/** Aggregated "Cho9chmen got this wrong" counters, reviewed by the team in the backoffice. */
@Injectable()
export class GuardFeedbackService {
  private readonly hits = new Map<string, { count: number; since: number }>();

  constructor(
    @InjectRepository(GuardFeedback) private readonly feedback: Repository<GuardFeedback>
  ) {}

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
