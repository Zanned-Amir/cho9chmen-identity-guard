import { NumericSoftDeleteEntity } from 'src/database/base.entity';
import { int_transformer } from 'src/database/transformers';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import {
  ORGANIZATION_MEMBER_STATUS,
  type OrganizationMemberStatus,
} from '../types/organization.types';
import { OrganizationRole } from './organization-role.entity';
import { Organization } from './organization.entity';

@Entity({ name: 'organization_members' })
@Unique('uq_organization_member', ['organization_id', 'user_id'])
export class OrganizationMember extends NumericSoftDeleteEntity {
  @Column({ type: 'bigint', transformer: int_transformer })
  organization_id: number;

  @Index('idx_organization_members_user')
  @Column({ type: 'bigint', transformer: int_transformer })
  user_id: number;

  @Index('idx_organization_members_role')
  @Column({ type: 'bigint', transformer: int_transformer })
  role_id: number;

  @Column({ type: 'varchar', length: 20, default: ORGANIZATION_MEMBER_STATUS.ACTIVE })
  status: OrganizationMemberStatus;

  @Column({ type: 'timestamptz', nullable: true })
  joined_at: Date | null;

  @ManyToOne(
    () => Organization,
    (organization) => organization.members,
    { onDelete: 'CASCADE' }
  )
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;

  @ManyToOne(
    () => User,
    (user) => user.organization_memberships,
    { onDelete: 'CASCADE' }
  )
  @JoinColumn({ name: 'user_id' })
  user: User;

  // RESTRICT: a role still held by someone can't be deleted (the API
  // refuses first, with ORGANIZATION_ROLE_IN_USE).
  @ManyToOne(() => OrganizationRole, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'role_id' })
  role: OrganizationRole;
}
