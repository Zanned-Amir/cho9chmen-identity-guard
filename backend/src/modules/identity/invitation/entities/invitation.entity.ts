import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { OrganizationRole } from 'src/modules/identity/organization/entities/organization-role.entity';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import {
  INVITATION_STATUS,
  type InvitationStatus,
  type InvitationTargetType,
} from '../types/invitation.types';

// One live invitation per address and target; resolved ones are history.
@Index('uq_invitations_pending', ['email', 'target_type', 'target_id'], {
  unique: true,
  where: `"status" = 'pending'`,
})
@Index('idx_invitations_target', ['target_type', 'target_id'])
@Entity({ name: 'invitations' })
export class Invitation extends NumericTimestampedEntity {
  /** Lower-cased; matched against the invitee's account email. */
  @Index('idx_invitations_email')
  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({ type: 'varchar', length: 50 })
  target_type: InvitationTargetType;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  target_id: number;

  /** The invitee's account, when one exists (or once they accept). */
  @Index('idx_invitations_user')
  @Column({ type: 'bigint', transformer: bigint_transformer, nullable: true })
  user_id: number | null;

  @Column({ type: 'bigint', transformer: bigint_transformer, nullable: true })
  inviter_id: number | null;

  /** Role the invitee gets on accepting (an organization role). */
  @Column({ type: 'bigint', transformer: bigint_transformer, nullable: true })
  role_id: number | null;

  /** sha256 of the emailed token; the token itself is never stored. */
  @Column({ type: 'varchar', length: 64, unique: true, select: false })
  token_hash: string;

  @Column({ type: 'varchar', length: 20, default: INVITATION_STATUS.PENDING })
  status: InvitationStatus;

  @Column({ type: 'timestamptz' })
  expires_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  resolved_at: Date | null;

  @ManyToOne(
    () => User,
    (user) => user.received_invitations,
    {
      nullable: true,
      onDelete: 'SET NULL',
    }
  )
  @JoinColumn({ name: 'user_id' })
  user: User | null;

  @ManyToOne(
    () => User,
    (user) => user.sent_invitations,
    { nullable: true, onDelete: 'SET NULL' }
  )
  @JoinColumn({ name: 'inviter_id' })
  inviter: User | null;

  // The API refuses to delete a role a pending invitation still names;
  // SET NULL only covers the organization itself going away.
  @ManyToOne(() => OrganizationRole, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'role_id' })
  role: OrganizationRole | null;
}
