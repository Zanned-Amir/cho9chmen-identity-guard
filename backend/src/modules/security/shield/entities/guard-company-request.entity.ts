import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity, Index } from 'typeorm';

export type GuardCompanyRequestStatus = 'pending' | 'created' | 'rejected';

/**
 * "We'd like Cho9chmen for our company": sent from the public form, reviewed in the backoffice.
 * Our team creates the company from it; the contact then sets a password from the emailed link.
 */
@Entity({ name: 'shield_company_requests' })
export class GuardCompanyRequest extends NumericTimestampedEntity {
  @Column({ type: 'varchar', length: 100 })
  company_name: string;

  @Column({ type: 'varchar', length: 120 })
  contact_name: string;

  @Index('ix_shield_company_requests_email')
  @Column({ type: 'varchar', length: 254 })
  contact_email: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  contact_phone: string | null;

  @Column({ type: 'integer', nullable: true })
  employees: number | null;

  /** The company's own sign-in page to protect (webmail, VPN…), if they gave one. */
  @Column({ type: 'varchar', length: 253, nullable: true })
  login_domain: string | null;

  @Column({ type: 'text', nullable: true })
  message: string | null;

  @Index('ix_shield_company_requests_status')
  @Column({ type: 'varchar', length: 12, default: 'pending' })
  status: GuardCompanyRequestStatus;

  @Column({ type: 'integer', nullable: true })
  organization_id: number | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  review_note: string | null;
}
