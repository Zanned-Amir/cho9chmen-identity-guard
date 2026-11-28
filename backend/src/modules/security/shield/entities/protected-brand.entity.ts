import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity, Index } from 'typeorm';

/** A brand whose official domains the guard knows; lookalikes of it are blocked. */
@Index('uq_protected_brand_slug', ['slug'], { unique: true })
@Entity({ name: 'shield_protected_brands' })
export class ProtectedBrand extends NumericTimestampedEntity {
  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 120 })
  slug: string;

  /** Words that identify the brand in a domain or page title (lowercase). */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  keywords: string[];

  /** Domains that really belong to the brand; subdomains are included. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  official_domains: string[];

  @Column({ type: 'varchar', length: 60, nullable: true })
  category: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  logo_url: string | null;

  /** Confirmed by the brand itself (brand partners) or by our team. */
  @Column({ type: 'boolean', default: false })
  verified: boolean;

  /** Fictional brand used only for demos and tests. */
  @Column({ type: 'boolean', default: false })
  is_demo: boolean;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;
}
