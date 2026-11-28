import { NumericBaseEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, CreateDateColumn, Entity, Index } from 'typeorm';
import type { OrganizationActivityAction } from './organization-activity.types';

/**
 * Append-only: never updated, so no updated_at. Its own table rather than
 * the shared activity_logs, so organization history gets an index shaped
 * for its one query and a retention policy of its own.
 *
 * Deliberately no foreign keys: inserting must stay cheap, and the history
 * outlives what it mentions (removed members, deleted roles).
 *
 * Built so that partitioning by created_at (monthly) can be added later
 * without changing any query — worth it at tens of millions of rows.
 */
// The timeline query is `WHERE organization_id = ? AND id < ? ORDER BY id
// DESC LIMIT n`: this index answers it by reading exactly n entries,
// however long the history. ids grow with time, so id order is time order.
@Index('idx_org_activity_org_id', ['organization_id', 'id'])
// BRIN on created_at for the retention cron: a few KB for millions of rows
// and nearly free on insert, because rows arrive in time order. TypeORM
// can't declare BRIN, so the migration creates it; synchronize: false keeps
// TypeORM from dropping it.
@Index('idx_org_activity_created_brin', { synchronize: false })
@Entity({ name: 'organization_activity_logs' })
export class OrganizationActivityLog extends NumericBaseEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  organization_id: number;

  @Column({ type: 'varchar', length: 50 })
  action: OrganizationActivityAction;

  /** Who did it; null for the system (expiry cron, backoffice approval…). */
  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  actor_id: number | null;

  /** Ids and before/after values, never whole entities. */
  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown> | null;

  @CreateDateColumn({ type: 'timestamptz', update: false })
  created_at: Date;
}
