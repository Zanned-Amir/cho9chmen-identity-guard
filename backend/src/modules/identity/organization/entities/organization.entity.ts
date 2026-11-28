import { NumericSoftDeleteEntity } from 'src/database/base.entity';
import { bigint_transformer, int_transformer } from 'src/database/transformers';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, OneToOne } from 'typeorm';
import {
  ORGANIZATION_STATUS,
  ORGANIZATION_TYPE,
  type OrganizationStatus,
  type OrganizationType,
} from '../types/organization.types';
import { OrganizationConfig } from './organization-config.entity';
import { OrganizationMember } from './organization-member.entity';

// At most one organization per linked entity (one per seller, say).
@Index('uq_organizations_type_ref', ['type', 'type_id'], {
  unique: true,
  where: '"type_id" IS NOT NULL',
})
@Entity({ name: 'organizations' })
export class Organization extends NumericSoftDeleteEntity {
  @Column({ type: 'varchar', length: 100, unique: true })
  name: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  slug: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** See ORGANIZATION_TYPE: what entity, if any, this organization fronts. */
  @Column({ type: 'varchar', length: 50, default: ORGANIZATION_TYPE.DEFAULT })
  type: OrganizationType;

  /** Id of that entity (seller.id, provider.id…); NULL for `default`. */
  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  type_id: number | null;

  @Column({ type: 'varchar', length: 20, default: ORGANIZATION_STATUS.ACTIVE })
  status: OrganizationStatus;

  @Column({ type: 'boolean', default: false })
  is_verified: boolean;

  /** Mirrors the member holding the owner role; both move together. */
  @Column({ type: 'bigint', transformer: int_transformer })
  owner_id: number;

  @ManyToOne(
    () => User,
    (user) => user.owned_organizations,
    {
      nullable: false,
      onDelete: 'RESTRICT',
    }
  )
  @JoinColumn({ name: 'owner_id' })
  owner: User;

  @OneToMany(
    () => OrganizationMember,
    (member) => member.organization
  )
  members: OrganizationMember[];

  @OneToOne(
    () => OrganizationConfig,
    (config) => config.organization,
    { cascade: true }
  )
  config: OrganizationConfig;
}
