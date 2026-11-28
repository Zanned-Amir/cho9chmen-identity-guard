import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import {
  DEFAULT_PUSH_PROVIDER,
  type PushDevicePlatform,
  type PushProvider,
} from '../types/push.types';

/**
 * One installed app instance a push can be delivered to.
 *
 * This is the push equivalent of `User.phone_number` for SMS — a transport
 * address — which is why it lives with the transport rather than in the
 * notification domain. It is a table and not a user column for the reason
 * SMS does not need one: a staff member can be signed in on a phone and a
 * tablet at once, and both should buzz.
 *
 * Rows are never deleted on a failed send, only deactivated: a token that
 * comes back DeviceNotRegistered today can be re-registered by the same
 * install tomorrow (reinstall, restored backup), and keeping the row means
 * that re-registration updates a known device instead of racing the unique
 * index.
 */
@Entity('push_devices')
// The one index worth having, and it is a constraint rather than a
// tuning choice: registration upserts on the token, so without
// uniqueness the same handset could end up with two live rows and get
// every alert twice. The lookups this table serves — a user's devices,
// a device by its install id — run against a few dozen staff handsets,
// where a sequential scan is faster than an index and cheaper to keep
// correct.
@Index('uq_push_devices_token', ['token'], { unique: true })
export class PushDevice extends NumericTimestampedEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  user_id: number;

  /**
   * The install this token belongs to.
   *
   * Expo can hand the same install a *new* token (a restore, a long gap
   * between launches). Without something stable underneath, that would
   * leave the old token behind as a second live row and the device would
   * be notified twice. Registration matches on this first and moves the
   * row.
   */
  @Column({ type: 'varchar', length: 255, nullable: true })
  device_id: string | null;

  @Column({ type: 'varchar' })
  token: string;

  @Column({ type: 'varchar' })
  platform: PushDevicePlatform;

  @Column({ type: 'varchar', default: DEFAULT_PUSH_PROVIDER })
  provider: PushProvider;

  /** What the staff member sees in a "signed-in devices" list — Expo gives
   * us `Device.deviceName` ("Amir's iPhone"), which is far more use there
   * than a token prefix. */
  @Column({ type: 'varchar', nullable: true })
  device_name: string | null;

  @Column({ type: 'varchar', nullable: true })
  app_version: string | null;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  /** Refreshed on every re-registration (the app registers at each cold
   * start), so a device that stopped checking in is visible as stale
   * without waiting for a push to fail against it. */
  @Column({ type: 'timestamptz', nullable: true })
  last_seen_at: Date | null;

  @ManyToOne(() => User, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
