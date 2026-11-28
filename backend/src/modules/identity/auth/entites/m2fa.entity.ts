// auth/entities/m2fa.entity.ts
import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';

import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { User } from '../../users/entities/user.entity';

@Entity('m2fa')
export class M2FA extends NumericTimestampedEntity {
  @Column({ type: 'bigint', unique: true, transformer: bigint_transformer })
  user_id: number;

  // ===== TOTP (Authenticator App) =====
  @Column({ default: false })
  totp_enabled: boolean;

  @Column({
    type: 'text',
    nullable: true,
    select: false,
  })
  totp_secret: string | null; // Encrypted, permanent secret for TOTP

  @Column({ type: 'timestamptz', nullable: true })
  totp_verified_at: Date | null;

  // ===== Email OTP (NOT stored here - use Redis) =====

  @Column({ type: 'timestamptz', nullable: true })
  email_otp_last_sent_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  sms_otp_last_sent_at: Date | null;

  // ===== Backup Codes =====
  @Column({ type: 'json', nullable: true, select: false })
  backup_codes: string[] | null; // Hashed backup codes

  @Column({ type: 'int', default: 0 })
  backup_codes_used: number;

  @Column({ type: 'int', default: 0 })
  failed_attempts: number;

  @Column({ type: 'timestamptz', nullable: true })
  last_failed_attempt_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  locked_until: Date | null;

  @OneToOne(
    () => User,
    (user) => user.m2fa,
    { onDelete: 'CASCADE' }
  )
  @JoinColumn({ name: 'user_id' })
  user: User;
}
