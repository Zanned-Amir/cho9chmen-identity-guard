import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { Column, Entity, Index, JoinColumn, OneToOne } from 'typeorm';

export type GuardMode = 'block' | 'warn';
export type GuardAiKeyStatus = 'connected' | 'rejected';

/** How the guard behaves for a company's enrolled employees. */
@Index('uq_org_guard_settings_org', ['organization_id'], { unique: true })
@Index('uq_org_guard_settings_code', ['enrollment_code'], { unique: true })
@Entity({ name: 'shield_organization_settings' })
export class OrganizationGuardSettings extends NumericTimestampedEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  organization_id: number;

  @OneToOne(() => Organization, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;

  /** The company's own sign-in domains (webmail, VPN, SSO); lookalikes are blocked. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  login_domains: string[];

  /**
   * Login domains our team has checked belong to the company. Only these (and the company's
   * keywords) join the shared registry; unapproved ones apply to the company's own staff only.
   */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  approved_login_domains: string[];

  /** Company rule: employees may never type credentials on these sites (e.g. personal webmail, file-sharing). */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  blocked_domains: string[];

  /** Company rule: partner or internal sites the guard never interrupts for this company's staff. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  trusted_domains: string[];

  /** Words that identify the company in a lookalike domain (lowercase). */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  keywords: string[];

  @Column({ type: 'varchar', length: 10, default: 'block' })
  mode: GuardMode;

  @Column({ type: 'boolean', default: false })
  allow_override: boolean;

  @Column({ type: 'varchar', length: 5, default: 'fr' })
  default_language: string;

  /** Entered in the extension to join the company's protection. */
  @Column({ type: 'varchar', length: 16 })
  enrollment_code: string;

  /** The company's own Anthropic key, AES-256-GCM encrypted. Never selected by default, never returned. */
  @Column({ type: 'text', nullable: true, select: false })
  ai_api_key_encrypted: string | null;

  /** Safe to show: "sk-ant-…abcd". */
  @Column({ type: 'varchar', length: 24, nullable: true })
  ai_api_key_hint: string | null;

  /** Model used with the company's key; null = platform policy. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  ai_model: string | null;

  @Column({ type: 'varchar', length: 12, nullable: true })
  ai_key_status: GuardAiKeyStatus | null;

  @Column({ type: 'timestamptz', nullable: true })
  ai_key_checked_at: Date | null;

  /** Where "a page is imitating your company" alerts go (security team mailbox). */
  @Column({ type: 'varchar', length: 254, nullable: true })
  alert_email: string | null;

  /** Slack / Teams incoming webhook, AES-256-GCM encrypted (the URL is a secret). Never returned. */
  @Column({ type: 'text', nullable: true, select: false })
  alert_webhook_encrypted: string | null;

  /** Safe to show: "hooks.slack.com/…a1b2". */
  @Column({ type: 'varchar', length: 80, nullable: true })
  alert_webhook_hint: string | null;
}
