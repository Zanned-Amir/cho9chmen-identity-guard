import { NumericSoftDeleteEntity } from 'src/database/base.entity';
import { M2FA } from 'src/modules/identity/auth/entites/m2fa.entity';
import { OtpToken } from 'src/modules/identity/auth/entites/otp-token.entity';
import { RefreshToken } from 'src/modules/identity/auth/entites/refresh-token.entity';
import { Token } from 'src/modules/identity/auth/entites/token.entity';
import { OAuthAccount } from 'src/modules/identity/oauth/entities/oauth_account.entity';
import { Session } from 'src/modules/identity/sessions/entities/session.entity';
import { TeamMember } from 'src/modules/identity/teams/entities/team-member.entity';
import { Invitation } from 'src/modules/identity/invitation/entities/invitation.entity';
import { OrganizationMember } from 'src/modules/identity/organization/entities/organization-member.entity';
import { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { NotificationRecipient } from 'src/modules/platform/notification/in-app/entities/notification-recipient.entity';
import {
  Column,
  Entity,
  JoinTable,
  ManyToMany,
  OneToMany,
  OneToOne,
} from 'typeorm';
import { ACCOUNT_STATUS, type AccountStatusType } from '../types/users.types';
import { Role } from './role.entity';
import { UserAddress } from './user-address.entity';
import { UserSettings } from './user-settings.entity';
@Entity({
  name: 'users',
})
export class User extends NumericSoftDeleteEntity {
  @Column({ type: 'varchar', unique: true })
  email: string;

  @Column({ type: 'varchar', select: false })
  password: string;

  @Column({ type: 'varchar', unique: true, nullable: true })
  phone_number: string | null;

  @Column({ type: 'varchar' })
  full_name: string;

  @Column({
    type: 'enum',
    enum: ACCOUNT_STATUS,
    default: ACCOUNT_STATUS.active,
  })
  status: AccountStatusType;

  @Column({ type: 'boolean', default: false })
  is_verified: boolean;

  @Column({ type: 'boolean', default: false })
  is_m2fa_enabled: boolean;

  /**
   * Whether this customer has resolved the onboarding flow (completed OR
   * skipped — both stop it reappearing).
   *
   * Denormalized on purpose: login and /auth/me are the hottest queries in
   * the app and this is the one fact they need in order to route, so it
   * lives here rather than costing a join to UserSettings.onboarding on
   * every one of them. Safe to duplicate because there is exactly one
   * writer — UsersService.resolveMyOnboarding, which updates this and the
   * detailed state together in a single transaction.
   *
   * Defaults to FALSE so a new account actually sees the flow. It was
   * previously true, which would have marked every signup as already done.
   * Rows created before this change keep their existing value, so current
   * customers are not sprung with it retroactively.
   */
  @Column({ type: 'boolean', default: false })
  on_boarding_completed: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  last_login_at: Date | null;

  @Column({ type: 'boolean', default: false })
  password_reset_required: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  suspended_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  suspension_ends_at: Date | null;

  @Column({ type: 'varchar', nullable: true })
  suspension_reason: string | null;

  @OneToOne(() => UserSettings, (userSettings) => userSettings.user)
  settings: UserSettings;

  // onDelete was 'SET NULL', which is invalid for a many-to-many join
  // table's FK column — user_roles.user_id is part of the join row's key
  // and is NOT NULL, so Postgres's own ON DELETE SET NULL action failed
  // outright the first time anything actually hard-deleted a user
  // ("null value in column user_id... violates not-null constraint").
  // CASCADE is the only correct behavior here: the join row (this user
  // has that role) is meaningless once the user is gone, so it should
  // just be deleted along with them, not left dangling.
  @ManyToMany(() => Role, { onDelete: 'CASCADE', nullable: true })
  @JoinTable({
    name: 'user_roles',
    joinColumn: { name: 'user_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'role_id', referencedColumnName: 'id' },
  })
  roles: Role[];

  @OneToMany(() => Session, (session) => session.user)
  sessions: Session[];

  @OneToMany(() => RefreshToken, (token) => token.user)
  refresh_tokens: RefreshToken[];

  @OneToOne(() => M2FA, (m2fa) => m2fa.user)
  m2fa: M2FA | null;

  @OneToMany(() => Token, (token) => token.user)
  tokens: Token[];

  @OneToMany(() => OtpToken, (otpToken) => otpToken.user)
  otp_tokens: OtpToken[];

  @OneToMany(() => OAuthAccount, (oauth) => oauth.user, {
    cascade: true,
    eager: false,
    onDelete: 'CASCADE',
  })
  oauth_accounts: OAuthAccount[];

  @OneToMany(() => UserAddress, (address) => address.user, { cascade: true })
  addresses: UserAddress[];

  @OneToMany(
    () => NotificationRecipient,
    (notificationRecipient) => notificationRecipient.user,
  )
  notifications: NotificationRecipient[];

  @OneToMany(() => TeamMember, (teamMember) => teamMember.user)
  team_memberships: TeamMember[];

  @OneToMany(() => OrganizationMember, (member) => member.user)
  organization_memberships: OrganizationMember[];

  @OneToMany(() => Organization, (organization) => organization.owner)
  owned_organizations: Organization[];

  @OneToMany(() => Invitation, (invitation) => invitation.user)
  received_invitations: Invitation[];

  @OneToMany(() => Invitation, (invitation) => invitation.inviter)
  sent_invitations: Invitation[];
}
