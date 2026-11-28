import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity, OneToMany } from 'typeorm';
import { type NotificationTargetType } from '../types/in-app.types';
import {
  NOTIFICATION_SCOPES,
  type NotificationScope,
  type NotificationTemplateType,
} from '../../types/notification.types';
import { NotificationRecipient } from './notification-recipient.entity';

@Entity('notifications')
export class Notification extends NumericTimestampedEntity {
  @Column({ type: 'varchar', length: 100 })
  type: NotificationTemplateType;

  @Column({ type: 'jsonb', nullable: false, default: () => "'{}'" })
  data: Record<string, unknown>;

  @Column({ type: 'varchar', length: 20 })
  target_type: NotificationTargetType;

  @Column({ type: 'jsonb', nullable: false, default: () => "'{}'" })
  targeting: Record<string, unknown>;

  @Column('text', {
    array: true,
    nullable: true,
    default: [NOTIFICATION_SCOPES.USER],
  })
  scopes: NotificationScope[];

  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  creater_id: number | null;

  @OneToMany(() => NotificationRecipient, (recipient) => recipient.notification)
  recipients: NotificationRecipient[];
}
