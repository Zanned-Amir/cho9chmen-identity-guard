import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity, Index } from 'typeorm';
import type { IndicatorType, ScanVerdict, ThreatCategory } from '../../security.types';

/** A domain, URL, phone number or email seen in scams, aggregated across every scan. */
@Index('uq_threat_indicator', ['type', 'value'], { unique: true })
@Index('idx_threat_indicator_hits', ['hits'])
@Entity({ name: 'security_threat_indicators' })
export class ThreatIndicator extends NumericTimestampedEntity {
  @Column({ type: 'varchar', length: 10 })
  type: IndicatorType;

  @Column({ type: 'varchar', length: 512 })
  value: string;

  /** Worst verdict this indicator has appeared in. */
  @Column({ type: 'varchar', length: 12 })
  verdict: ScanVerdict;

  @Column({ type: 'varchar', length: 30, nullable: true })
  category: ThreatCategory | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  impersonated_brand: string | null;

  /** Scans that contained it with a scam or suspicious verdict. */
  @Column({ type: 'int', default: 0 })
  hits: number;

  /** Users who explicitly reported it. */
  @Column({ type: 'int', default: 0 })
  reports: number;

  /** Staff confirmed it as malicious (or cleared it as a false positive). */
  @Column({ type: 'boolean', nullable: true })
  confirmed: boolean | null;

  @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  first_seen_at: Date;

  @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  last_seen_at: Date;
}
