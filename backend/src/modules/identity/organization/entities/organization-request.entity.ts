import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import {
  ORGANIZATION_REQUEST_STATUS,
  type OrganizationRequestStatus,
} from '../types/organization.types';
import { Organization } from './organization.entity';

/**
 * Someone asking the backoffice for an organization. Approving creates it,
 * with the requester as owner; the row stays as the record of who asked,
 * what for, and who decided.
 */
// One request under review per person, and per slug.
@Index('uq_organization_requests_pending_requester', ['requester_id'], {
  unique: true,
  where: `"status" = 'pending'`,
})
@Index('uq_organization_requests_pending_slug', ['slug'], {
  unique: true,
  where: `"status" = 'pending'`,
})
@Index('idx_organization_requests_status', ['status'])
@Entity({ name: 'organization_requests' })
export class OrganizationRequest extends NumericTimestampedEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  requester_id: number;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 100 })
  slug: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 5, default: 'en' })
  language: string;

  @Column({ type: 'varchar', length: 64, default: 'UTC' })
  timezone: string;

  /** Whatever the form asks besides the basics: website, size, use case… */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  details: Record<string, unknown>;

  @Column({ type: 'varchar', length: 20, default: ORGANIZATION_REQUEST_STATUS.PENDING })
  status: OrganizationRequestStatus;

  /** The reviewer's reason — required when rejecting, shown to the requester. */
  @Column({ type: 'text', nullable: true })
  review_note: string | null;

  @Column({ type: 'bigint', transformer: bigint_transformer, nullable: true })
  reviewed_by_id: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  reviewed_at: Date | null;

  /** The organization created on approval. */
  @Column({ type: 'bigint', transformer: bigint_transformer, nullable: true })
  organization_id: number | null;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requester_id' })
  requester: User;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'reviewed_by_id' })
  reviewed_by: User | null;

  @ManyToOne(() => Organization, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization | null;
}
