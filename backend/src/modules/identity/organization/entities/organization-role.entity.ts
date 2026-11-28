import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { Organization } from './organization.entity';

/**
 * A role inside organizations — separate from `roles`, which grant global
 * (backoffice/app-wide) permissions to users directly. These are assigned
 * per membership, so one person can hold different roles in different
 * organizations.
 */
// Postgres treats NULLs as distinct, so built-ins need their own index.
@Index('uq_organization_roles_builtin_name', ['name'], {
  unique: true,
  where: '"organization_id" IS NULL',
})
@Index('uq_organization_roles_org_name', ['organization_id', 'name'], {
  unique: true,
  where: '"organization_id" IS NOT NULL',
})
@Entity({ name: 'organization_roles' })
export class OrganizationRole extends NumericTimestampedEntity {
  /** NULL for the built-ins every organization shares (owner/admin/member). */
  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  organization_id: number | null;

  @Column({ type: 'varchar', length: 50 })
  name: string;

  @Column({ type: 'varchar', length: 100 })
  label: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** OrganizationPermission strings. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  permissions: string[];

  /**
   * Higher outranks lower. A member only manages members, assigns roles
   * and edits roles ranked strictly below their own.
   */
  @Column({ type: 'int' })
  rank: number;

  /** Built-ins: never edited or deleted through the API. */
  @Column({ type: 'boolean', default: false })
  is_system: boolean;

  @ManyToOne(() => Organization, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization | null;
}
