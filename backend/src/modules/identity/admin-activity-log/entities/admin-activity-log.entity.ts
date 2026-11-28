import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity } from 'typeorm';
import type { ActivityLogAction, ActivityLogStatus } from '../../auth/types/auth.types';

/**
 * Audit trail for backoffice/team actions (invites, role changes, session
 * revokes, logins, ...) — powers the "Journal d'activité" page under
 * Équipe & rôles. Distinct from platform/activity-log, which tracks
 * e-commerce entity events (orders, products, campaigns, gift cards).
 *
 * Actor and target identity are denormalized (snapshotted at write time)
 * rather than joined via FK — standard audit-log practice: the log must
 * still read correctly after the actor or target is renamed or deleted.
 */
@Entity({ name: 'admin_activity_logs' })
export class AdminActivityLog extends NumericTimestampedEntity {
  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  actor_id: number | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  actor_name: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  actor_email: string | null;

  @Column({ type: 'varchar' })
  action: ActivityLogAction;

  @Column({
    type: 'varchar',
    default: 'success',
  })
  status: ActivityLogStatus;

  @Column({ type: 'varchar', length: 50, nullable: true })
  target_type: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  target_id: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  target_label: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  message: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ip_address: string | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any> | null;
}
