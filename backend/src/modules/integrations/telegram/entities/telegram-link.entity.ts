import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity } from 'typeorm';
import { bigint_transformer } from 'src/database/transformers';

@Entity({
  name: 'telegram_links',
})
export class TelegramLink extends NumericTimestampedEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  user_id: number;

  @Column({ type: 'varchar' })
  chat_id: string;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  authorized_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  expires_at: Date;
}
