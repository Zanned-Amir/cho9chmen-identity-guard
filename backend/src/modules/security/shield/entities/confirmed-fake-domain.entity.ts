import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity, Index } from 'typeorm';

/**
 * A domain users reported as fake and our team confirmed. The guard blocks credential entry there.
 * Never published: it only acts as evidence on the block screen.
 */
@Index('uq_confirmed_fake_domain', ['domain'], { unique: true })
@Entity({ name: 'shield_confirmed_fakes' })
export class ConfirmedFakeDomain extends NumericTimestampedEntity {
  @Column({ type: 'varchar', length: 253 })
  domain: string;

  /** The brand the page imitates, if the reviewer knows it (for the "real site" button). */
  @Column({ type: 'varchar', length: 120, nullable: true })
  imitated_brand: string | null;

  /** User reports counted when the team confirmed it. */
  @Column({ type: 'integer', default: 0 })
  report_count: number;
}
