import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity, Index } from 'typeorm';
import {
  type ActivityLogAction,
  type ActivityLogEntityType,
} from '../types/activity-log.types';

@Entity({ name: 'activity_logs' })
@Index('idx_activity_logs_entity', ['entity_type', 'entity_id'])
export class ActivityLog extends NumericTimestampedEntity {
  @Column({
    type: 'varchar',
  })
  entity_type: ActivityLogEntityType;

  @Column({
    type: 'varchar',
  })
  entity_id: string;

  @Column({
    type: 'varchar',
  })
  action: ActivityLogAction;

  @Column({
    type: 'bigint',
    nullable: true,
    transformer: bigint_transformer,
  })
  actor_id: number | null;

  @Column({
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  message: string | null;

  @Column({
    type: 'jsonb',
    nullable: true,
  })
  metadata: Record<string, any> | null;
}
