import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { User } from '../../users/entities/user.entity';
import { TOKEN_TYPE, type TokenType } from '../types/auth.types';

@Entity({ name: 'tokens' })
export class Token extends NumericTimestampedEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  user_id: number;

  @Column({ type: 'enum', enum: TOKEN_TYPE })
  type: string | TokenType;

  @Column({ type: 'text', unique: true })
  token: string;

  @Column({ type: 'timestamptz' })
  expires_at: Date;

  @ManyToOne(
    () => User,
    (user) => user.tokens,
    {
      onDelete: 'CASCADE',
      eager: false,
    }
  )
  @JoinColumn({ name: 'user_id' })
  user: User;
}
