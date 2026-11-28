import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity } from 'typeorm';
import { BACKOFFICE_PASSWORD_POLICIES } from '../types/app-config.types';

/**
 * Single-row (id = 1) runtime settings, editable from the backoffice and
 * cached in memory by AppConfigService. Changes are broadcast over Redis
 * pub/sub so every running instance reloads without a restart.
 */
@Entity({ name: 'app_config' })
export class AppConfig extends NumericTimestampedEntity {
  @Column({ type: 'varchar', default: 'My App' })
  app_name: string;

  @Column({ type: 'varchar', nullable: true })
  address: string | null;

  @Column({ type: 'varchar', nullable: true })
  contact_email: string | null;

  @Column({ type: 'varchar', nullable: true })
  contact_phone: string | null;

  @Column({ type: 'varchar', default: 'UTC' })
  timezone: string;

  // ==== Security =====

  @Column({ type: 'boolean', default: true })
  backoffice_m2fa_enabled: boolean;

  /**
   * On (the default) leaves a new user unverified until they confirm their
   * e-mail. Off marks them verified at creation — useful for staff-created
   * accounts or a pre-production box with no real mailbox behind them.
   */
  @Column({ type: 'boolean', default: true })
  require_email_confirmation: boolean;

  @Column({
    type: 'varchar',
    default: BACKOFFICE_PASSWORD_POLICIES.MIN_12_WITH_UPPER_LOWER_NUMBER_SYMBOL,
  })
  backoffice_password_policy: string;

  @Column({
    type: 'int',
    // 30 days
    default: 30 * 24 * 60,
  })
  session_expiration_minutes: number;

  @Column({ type: 'boolean', default: true })
  alert_on_new_device: boolean;

  /**
   * Cloudflare Turnstile on the unauthenticated forms (login, register…).
   * Off by default: it needs a real site key below before it does anything.
   */
  @Column({ type: 'boolean', default: false })
  turnstile_enabled: boolean;

  /**
   * Public by nature — the key Cloudflare's widget embeds client-side. The
   * matching secret (TURNSTILE_SECRET_KEY) stays in the backend's .env.
   */
  @Column({ type: 'varchar', nullable: true })
  turnstile_site_key: string | null;

  // ==== Maintenance ====

  @Column({ type: 'boolean', default: false })
  is_under_maintenance: boolean;

  @Column({ type: 'varchar', nullable: true })
  maintenance_message: string | null;

  /**
   * Off (the default): maintenance only takes down the public app —
   * MaintenanceGuard exempts staff sessions so the team keeps working.
   * On: staff lose that exemption too. Only meaningful while
   * is_under_maintenance is on.
   */
  @Column({ type: 'boolean', default: false })
  maintenance_blocks_backoffice: boolean;

  // ==== Notification channels ====
  // Kill switches checked at each channel's worker. Account-security mail
  // (OTP, password reset, verification) always sends regardless.

  @Column({ type: 'boolean', default: true })
  sms_notifications_enabled: boolean;

  @Column({ type: 'boolean', default: true })
  email_notifications_enabled: boolean;

  @Column({ type: 'boolean', default: true })
  push_notifications_enabled: boolean;
}
