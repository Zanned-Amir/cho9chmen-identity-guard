import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { In, Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import type { TimelineQueryDto } from './dto/timeline-query.dto';
import { OrganizationActivityLog } from './organization-activity-log.entity';
import {
  DEFAULT_TIMELINE_LIMIT,
  type OrganizationActivityAction,
  RETENTION_BATCH_SIZE,
} from './organization-activity.types';

export interface OrganizationActivityInput {
  organization_id: number;
  action: OrganizationActivityAction;
  /** Who did it; null for the system. */
  actor_id: number | null;
  /** Ids and before/after values, never whole entities. */
  metadata?: Record<string, unknown>;
}

/**
 * An organization's own history, shown to its owners and admins — the
 * counterpart of the backoffice Journal (admin-activity-log), which records
 * what staff did.
 */
@Injectable()
export class OrganizationActivityService {
  private readonly logger = new Logger(OrganizationActivityService.name);

  constructor(
    @InjectRepository(OrganizationActivityLog)
    private readonly logRepository: Repository<OrganizationActivityLog>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>
  ) {}

  /**
   * Fire-and-forget: the action that happened doesn't wait for its history
   * entry, and a failed insert only logs a warning. (The backoffice audit
   * trail, which has to be complete, is written separately.)
   */
  record(...entries: OrganizationActivityInput[]): void {
    if (!entries.length) return;
    this.logRepository
      .insert(
        entries.map((e) => ({
          organization_id: e.organization_id,
          action: e.action,
          actor_id: e.actor_id,
          // jsonb: TypeORM's insert typing can't see through Record<string, unknown>.
          metadata: (e.metadata ?? null) as QueryDeepPartialEntity<Record<string, unknown>> | null,
        }))
      )
      .catch((error: unknown) =>
        this.logger.warn(
          `Organization activity not recorded: ${error instanceof Error ? error.message : error}`
        )
      );
  }

  /**
   * Newest first, keyset-paginated: pass `next_cursor` back as `before` for
   * the following page. No OFFSET and no COUNT(*), so page 1 000 costs the
   * same as page 1.
   */
  async getTimeline(organization_id: number, query: TimelineQueryDto) {
    const limit = query.limit ?? DEFAULT_TIMELINE_LIMIT;

    const qb = this.logRepository
      .createQueryBuilder('log')
      .where('log.organization_id = :organization_id', { organization_id })
      .orderBy('log.id', 'DESC')
      // One extra row tells us whether there is a next page.
      .take(limit + 1);
    if (query.before) qb.andWhere('log.id < :before', { before: query.before });
    if (query.action?.length) qb.andWhere('log.action IN (:...actions)', { actions: query.action });
    if (query.actor_id) qb.andWhere('log.actor_id = :actor_id', { actor_id: query.actor_id });

    const rows = await qb.getMany();
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    // Names at read time, for at most `limit` distinct people.
    const actorIds = [...new Set(page.map((e) => e.actor_id).filter((id) => id !== null))];
    const actors = actorIds.length
      ? await this.userRepository.find({
          where: { id: In(actorIds) },
          select: ['id', 'full_name'],
          withDeleted: true,
        })
      : [];
    const byId = new Map(actors.map((a) => [a.id, a]));

    return {
      data: page.map(({ organization_id: _o, ...entry }) => ({
        ...entry,
        actor: entry.actor_id !== null ? (byId.get(entry.actor_id) ?? null) : null,
      })),
      meta: {
        limit,
        next_cursor: hasMore ? page[page.length - 1].id : null,
      },
    };
  }

  /**
   * Deletes entries older than the cutoff in batches of RETENTION_BATCH_SIZE,
   * so no statement holds a long lock or bloats WAL in one go. The filter
   * runs on created_at itself (BRIN index), not on an id range: ids only
   * follow time until someone imports or backfills history.
   */
  async deleteOlderThan(cutoff: Date): Promise<number> {
    let deleted = 0;
    for (;;) {
      const result = await this.logRepository.query(
        `DELETE FROM organization_activity_logs
         WHERE id IN (
           SELECT id FROM organization_activity_logs WHERE created_at < $1 LIMIT $2
         )`,
        [cutoff, RETENTION_BATCH_SIZE]
      );
      const affected = Array.isArray(result) ? Number(result[1] ?? 0) : 0;
      deleted += affected;
      if (affected < RETENTION_BATCH_SIZE) return deleted;
    }
  }
}
