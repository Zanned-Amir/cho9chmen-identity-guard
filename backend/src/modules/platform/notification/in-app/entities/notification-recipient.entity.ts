import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { Notification } from './notification.entity';

@Entity('notification_recipients')
@Index('idx_notification_recipients_user_feed', ['user_id', 'created_at', 'id'])
@Index(
  'uq_notification_recipients_notification_user',
  ['notification_id', 'user_id'],
  { unique: true },
)
export class NotificationRecipient extends NumericTimestampedEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  notification_id: number;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  user_id: number;

  @Column({ type: 'timestamptz', nullable: true })
  read_at: Date | null;

  @ManyToOne(() => Notification, (notification) => notification.recipients, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'notification_id' })
  notification: Notification;

  @ManyToOne(() => User, (user) => user.notifications, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
