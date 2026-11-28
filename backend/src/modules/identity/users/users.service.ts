import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import type { Queue } from 'bullmq';
import * as passwordGenerator from 'generate-password';
import { type PaginateQuery, paginate } from 'nestjs-paginate';
import { getFileOptions } from 'src/common/utils/file.utils';
import { OAuthAccount } from 'src/modules/identity/oauth/entities/oauth_account.entity';
import type { OAuthProfile } from 'src/modules/identity/oauth/types/oauth-provider.interface';
import { Session } from 'src/modules/identity/sessions/entities/session.entity';
import {
  EMAIL_QUEUE,
  EMAIL_SUBJECTS,
  EMAIL_TEMPLATES,
  type InviteBackofficeEmailContext,
  type InviteUserEmailContext,
} from 'src/modules/integrations/email/types/email.types';
import { FileReference } from 'src/modules/platform/files/entities/file.entity';
import { FilesService } from 'src/modules/platform/files/files.service';
import { ENTITES_TYPES } from 'src/modules/platform/files/types/files.types';
import { AppConfigService } from 'src/modules/platform/app-config/app-config.service';
import {
  DataSource,
  type EntityManager,
  In,
  Not,
  type QueryRunner,
  type Repository,
} from 'typeorm';
import { AdminActivityLogService } from '../admin-activity-log/admin-activity-log.service';
import {
  EXPIRED_INVITATION_LINK,
  SALT_ROUNDS,
} from '../auth/constant/auth.constant';
import type { RegisterDto } from '../auth/dto/register.dto';
import { RefreshToken } from '../auth/entites/refresh-token.entity';
import { Token } from '../auth/entites/token.entity';
import { ROLE, TOKEN_TYPE } from '../auth/types/auth.types';
import { SESSION_REVOC_R } from '../sessions/types/session.types';
import type { CreateRoleDto } from './dto/create-role.dto';
import type {
  CreateUserAddressDto,
  UpdateUserAddressDto,
} from './dto/create-user-address.dto';
import type {
  CreateUserDto,
  InviteBackofficeMemberDto,
  InviteUserDto,
} from './dto/create-user.dto';
import type { DeleteRoleDto } from './dto/delete-role.dto';
import type { OptionUserAdminDto, OptionUserDto } from './dto/option-user.dto';
import type { ResetUserPasswordDto } from './dto/reset-user-password.dto';
import type { SuspendUserDto } from './dto/suspend.dto';
import type { UpdateRoleDto } from './dto/update-role.dto';
import type {
  UpdateUserSettingsDto,
  UpdateUserSettingsMeDto,
} from './dto/update-settings.dto';
import type { UpdateUserDto, UpdateUserMeDto } from './dto/update-user.dto';
import { Role } from './entities/role.entity';
import { UserAddress } from './entities/user-address.entity';
import { UserSettings } from './entities/user-settings.entity';
import { User } from './entities/user.entity';
import {
  rolesPaginateConfig,
  userAddressPaginateConfig,
  usersPaginateConfig,
} from './pagination/users.pagination';
import {
  ACCOUNT_STATUS,
  type BulkActionResult,
  ONBOARDING_STATUS,
  type OnboardingState,
  SETTINGS_LANGUAGE,
  SETTINGS_THEME,
  getMaxRoleLevel,
  hasInternalRole,
} from './types/users.types';
import type { OnboardingAnswersDto } from './dto/onboarding-answers.dto';
import { PushDeviceService } from 'src/modules/integrations/push/push-device.service';

@Injectable()
export class UsersService {
  private policy;

  private readonly invalidatingStatuses = new Set([
    ACCOUNT_STATUS.suspended,
    ACCOUNT_STATUS.deactivated,
    ACCOUNT_STATUS.soft_deleted,
  ]);

  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(Role) private readonly roleRepository: Repository<Role>,
    @InjectRepository(UserSettings)
    private readonly userSettingsRepository: Repository<UserSettings>,
    @InjectRepository(UserAddress)
    private readonly userAddressRepository: Repository<UserAddress>,
    @InjectRepository(FileReference)
    private readonly fileReferenceRepository: Repository<FileReference>,
    // Only read from — see hardDeleteUser's pre-flight guards.
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly filesService: FilesService,
    @InjectQueue(EMAIL_QUEUE) private emailQueue: Queue,
    @InjectRepository(Token)
    private readonly tokenRepository: Repository<Token>,
    private readonly appConfigService: AppConfigService,
    private readonly adminActivityLogService: AdminActivityLogService,
    private readonly pushDeviceService: PushDeviceService,
  ) {
    this.policy = {
      minLength: this.configService.get<number>(
        'PASSWORD_MIN_LENGTH',
        8, // default value
      ),
      requireUppercase: this.configService.get<boolean>(
        'PASSWORD_REQUIRE_UPPERCASE',
      ),
      requireLowercase: this.configService.get<boolean>(
        'PASSWORD_REQUIRE_LOWERCASE',
      ),
      requireNumbers: this.configService.get<boolean>(
        'PASSWORD_REQUIRE_NUMBERS',
      ),
      requireSpecialChars: this.configService.get<boolean>(
        'PASSWORD_REQUIRE_SPECIAL_CHARS',
      ),
    };
  }

  /**
   * Whether a new account must confirm its e-mail before counting as
   * verified. Read per call rather than cached, so flipping the switch
   * in Security settings applies to the next user created instead of
   * waiting for a restart.
   */
  private requiresEmailConfirmation(): boolean {
    return this.appConfigService.getConfig().require_email_confirmation;
  }

  private async invalidateUserAuthState(
    user_id: number,
    queryRunner?: QueryRunner,
  ): Promise<void> {
    const manager = queryRunner ? queryRunner.manager : this.dataSource.manager;
    const now = new Date();

    await manager.update(
      Session,
      {
        user_id,
        is_active: true,
      },
      {
        is_active: false,
        revoked_at: now,
        revoke_reason: SESSION_REVOC_R.system_cleanup,
      },
    );

    await manager.delete(RefreshToken, { user_id });

    // Suspended, deactivated or soft-deleted: the account cannot be used,
    // so its devices must stop being notified. (A hard delete is already
    // covered by the FK.)
    await this.pushDeviceService.deactivateAllPushDevicesForUser(user_id);
  }

  async createUser(dto: CreateUserDto) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    if (!dto.roles?.length) {
      throw new BadRequestException('User must have at least one role');
    }

    const user = await this.userRepository.findOne({
      where: { email: dto.email },
    });

    if (user) {
      throw new ConflictException('User with this email already exists');
    }

    const existingRoles = await this.roleRepository.findBy({
      id: In(dto.roles),
    });
    const existingRoleIds = existingRoles.map((role) => role.id);
    const missingRoleIds = dto.roles.filter(
      (id) => !existingRoleIds.includes(id),
    );

    if (missingRoleIds.length > 0) {
      throw new NotFoundException(
        `The following roles do not exist: ${missingRoleIds.join(', ')}`,
      );
    }

    // Backoffice roles are subject to the admin-configured
    // backoffice_password_policy (AppConfig) instead of the generic
    // policy — enforced here, not on the DTO, since it depends on which
    // roles are being assigned.
    const isInternal = hasInternalRole(existingRoles);
    const passwordPolicy = isInternal
      ? this.appConfigService.getBackofficePasswordRequirements()
      : this.policy;

    let plain_password: string;
    let hashed_password: string;

    if (dto.auto_generate_password) {
      const generatedPassword = passwordGenerator.generate({
        length: passwordPolicy.minLength || 10,
        numbers: passwordPolicy.requireNumbers || false,
        uppercase: passwordPolicy.requireUppercase || false,
        lowercase: passwordPolicy.requireLowercase || false,
        symbols: passwordPolicy.requireSpecialChars || false,
      });

      hashed_password = await bcrypt.hash(generatedPassword, SALT_ROUNDS);
      plain_password = generatedPassword;
    } else {
      if (isInternal) {
        this.appConfigService.assertBackofficePassword(dto.password);
      }

      plain_password = dto.password;
      hashed_password = await bcrypt.hash(dto.password, SALT_ROUNDS);
    }

    // TODO: email the plain password to the user if auto generated

    try {
      const manager = queryRunner.manager;

      // Create user (without roles - will be added after save)
      const user = manager.create(User, {
        email: dto.email,
        full_name: dto.full_name,
        password: hashed_password,
        phone_number: dto.phone_number || null,
        // An explicit is_verified on the DTO still wins — an admin
        // creating a colleague may say so directly. Otherwise the store
        // setting decides: with confirmation switched off, an account
        // that would sit unverified forever (no mailbox, nobody to click
        // the link) starts out usable instead.
        is_verified: dto.is_verified || !this.requiresEmailConfirmation(),
        is_m2fa_enabled: dto.is_m2fa_enabled || false,
      });

      // Save user
      const savedUser = await manager.save(user);

      // Assign roles to user (only once)
      await manager
        .createQueryBuilder()
        .relation(User, 'roles')
        .of(savedUser.id)
        .add(dto.roles);

      // Create default user settings
      await manager.save(UserSettings, {
        theme: SETTINGS_THEME.light,
        language: SETTINGS_LANGUAGE.fr,
        notifications_enabled: true,
        user_id: savedUser.id,
      });


      await queryRunner.commitTransaction();

      // Send email with temporary credentials if password was auto-generated
      if (dto.auto_generate_password) {
        const front_env = this.configService.getOrThrow<string>('FRONTEND_URL');

        const loginLink = `${front_env}/auth/login`;

        await this.emailQueue.add(
          'user-created',
          {
            template: EMAIL_TEMPLATES.userCreated,
            to: dto.email,
            subject: EMAIL_SUBJECTS.userCreated,
            context: {
              lang: 'fr' as const,
              username: dto.full_name,
              email: dto.email,
              temporaryPassword: plain_password,
              loginLink: loginLink,
            },
          },
          { removeOnComplete: true },
        );
      }
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async inviteBackoffice(dto: InviteBackofficeMemberDto, actor?: User) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    if (!dto.roles?.length) {
      throw new BadRequestException('User must have at least one role');
    }

    const existingRoles = await this.roleRepository.findBy({
      id: In(dto.roles),
    });
    const existingRoleIds = existingRoles.map((role) => role.id);
    const missingRoleIds = dto.roles.filter(
      (id) => !existingRoleIds.includes(id),
    );

    if (missingRoleIds.length > 0) {
      throw new NotFoundException(
        `The following roles do not exist: ${missingRoleIds.join(', ')}`,
      );
    }

    // Never let an admin invite someone into a role they don't themselves
    // outrank — otherwise a level-50 admin could hand out a level-100
    // super_admin role and instantly escalate. Same rule UserLevelGuard
    // enforces for acting on existing users, applied here at grant time.
    if (actor) {
      const actorMaxLevel = getMaxRoleLevel(actor.roles);
      const disallowedRoles = existingRoles.filter(
        (role) => role.level >= actorMaxLevel,
      );
      if (disallowedRoles.length > 0) {
        throw new ForbiddenException(
          `You cannot assign the following role(s), which are at or above your own level (${actorMaxLevel}): ${disallowedRoles
            .map((role) => role.label ?? role.name)
            .join(', ')}`,
        );
      }
    }

    // This endpoint only ever creates backoffice members — the temp
    // password (never surfaced to the user, who sets their own via the
    // invitation link) is still generated to the stricter backoffice
    // policy so it's never the weak link if the invite flow is bypassed.
    const backofficePolicy =
      this.appConfigService.getBackofficePasswordRequirements();
    const generatedPassword = passwordGenerator.generate({
      length: backofficePolicy.minLength || 10,
      numbers: backofficePolicy.requireNumbers || false,
      uppercase: backofficePolicy.requireUppercase || false,
      lowercase: backofficePolicy.requireLowercase || false,
      symbols: backofficePolicy.requireSpecialChars || false,
    });

    const hashed_password = await bcrypt.hash(generatedPassword, SALT_ROUNDS);

    try {
      const manager = queryRunner.manager;

      // check if user already exists
      const existingUser = await manager.findOne(User, {
        where: { email: dto.email },
      });

      if (existingUser) {
        throw new ConflictException('User with this email already exists');
      }

      // Create user (without roles - will be added after save)
      const user = manager.create(User, {
        email: dto.email,
        full_name: dto.full_name,
        password: hashed_password,
        phone_number: dto.phone_number || null,
        // An explicit is_verified on the DTO still wins — an admin
        // creating a colleague may say so directly. Otherwise the store
        // setting decides, same as createUser: with confirmation switched
        // off, an account starts out verified immediately rather than
        // sitting in a state nothing ever clears. Safe to let this follow
        // the store setting (an earlier version of this comment argued it
        // shouldn't, hardcoding false instead) now that acceptInvitation
        // no longer treats is_verified as an "already used" signal — see
        // its own comment. The token this method creates below is what
        // actually gates completion; is_verified is free to mean only
        // what it means everywhere else in the app.
        is_verified: dto.is_verified || !this.requiresEmailConfirmation(),
        is_m2fa_enabled: dto.is_m2fa_enabled || false,
      });

      // Save user
      const savedUser = await manager.save(user);

      // Assign roles to user (only once)
      await manager
        .createQueryBuilder()
        .relation(User, 'roles')
        .of(savedUser.id)
        .add(dto.roles);

      // Create default user settings
      await manager.save(UserSettings, {
        theme: SETTINGS_THEME.light,
        language: SETTINGS_LANGUAGE.fr,
        notifications_enabled: true,
        user_id: savedUser.id,
      });

      // Create a token for the user to use for invitation link

      const expired_at = new Date(Date.now() + EXPIRED_INVITATION_LINK);

      const uuidv4 = crypto.randomUUID();

      const token_combined = `${user.id}:${uuidv4}:${Date.now()}`;

      const token = manager.create(Token, {
        user_id: savedUser.id,
        type: TOKEN_TYPE.account_invitation,
        token: token_combined,
        expires_at: expired_at,
      });

      await manager.save(token);


      await queryRunner.commitTransaction();

      // Send email with temporary credentials if password was auto-generated

      const front_env = this.configService.getOrThrow<string>('FRONTEND_URL');

      // Every magic link — invite, reset, verify — funnels through the
      // single /auth/callback route, which reads `scope` to decide whether
      // to continue into the backoffice or storefront auth pages.
      const loginLink = `${front_env}/auth/callback?token=${token_combined}&type=${TOKEN_TYPE.account_invitation}&scope=backoffice`;

      await this.emailQueue.add(
        'invite-backoffice',
        {
          template: EMAIL_TEMPLATES.inviteBackoffice,
          to: dto.email,
          subject: EMAIL_SUBJECTS.inviteBackoffice,
          context: {
            lang: 'fr' as const,
            username: dto.full_name,
            email: dto.email,
            invitationLink: loginLink,
            expiryTime: expired_at,
          } as InviteBackofficeEmailContext,
        },
        { removeOnComplete: true },
      );

      if (actor) {
        await this.adminActivityLogService.log({
          actor_id: actor.id,
          actor_name: actor.full_name,
          actor_email: actor.email,
          action: 'member_invited',
          target_type: 'user',
          target_id: savedUser.id,
          target_label: dto.full_name,
        });
      }
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Whether this e-mail already belongs to an account, answered against
   * exactly what the create/invite paths themselves check: every account,
   * staff and customer alike, soft-deleted ones included. A form that only
   * searched the customer list would clear an address that createUser,
   * inviteUser and createCustomerAccountInTransaction all go on to reject.
   *
   * Returns who holds it, so the caller can offer to open that record
   * instead of a second one. Nothing beyond a name and an id: it answers a
   * question the caller is about to be told anyway by the refusal.
   */
  async checkEmailAvailability(email: string) {
    const user = await this.userRepository.findOne({
      where: { email },
      relations: ['roles'],
      withDeleted: true,
    });

    if (!user) return { exists: false as const };

    return {
      exists: true as const,
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      phone_number: user.phone_number,
      // Which side it is on decides what the caller can offer: a customer
      // vs. a colleague.
      is_internal: hasInternalRole(user.roles ?? []),
      // Still holds the address (the column is unique across deleted rows
      // too), but cannot be selected or invited until it is restored.
      is_deleted: user.deleted_at !== null,
    };
  }

  /**
   * Opens a customer account from inside another module's transaction —
   * e.g. a staff member creating a record on behalf of someone who has no
   * account yet.
   *
   * Takes the caller's EntityManager rather than opening its own
   * transaction, so the account and the record that asked for it are
   * committed together: a record that rolls back must not leave behind an
   * account the customer was never told about.
   *
   * Same shape as every other customer account (role, settings), so the
   * customer can sign in with it straight away.
   *
   * Returns the generated password when it generated one, so the caller
   * can mail it *after* its own transaction commits.
   */
  async createCustomerAccountInTransaction(
    manager: EntityManager,
    input: {
      email: string;
      full_name: string;
      phone_number?: string | null;
      /** Ignored when auto_generate_password is set. */
      password?: string;
      auto_generate_password?: boolean;
    },
  ): Promise<{ user: User; generatedPassword: string | null }> {
    const existing = await manager.findOne(User, {
      where: { email: input.email },
      withDeleted: true,
    });

    if (existing) {
      throw new ConflictException('User with this email already exists');
    }

    const userRole = await manager.findOne(Role, {
      where: { name: ROLE.user },
    });

    if (!userRole) {
      throw new InternalServerErrorException(
        `Default user role "${ROLE.user}" not found in database. Please ensure roles are seeded.`,
      );
    }

    // Same generator and same customer policy createUser/inviteUser use,
    // so an account opened this way is no weaker than any other.
    const generatedPassword = input.auto_generate_password
      ? passwordGenerator.generate({
          length: this.policy.minLength || 10,
          numbers: this.policy.requireNumbers || false,
          uppercase: this.policy.requireUppercase || false,
          lowercase: this.policy.requireLowercase || false,
          symbols: this.policy.requireSpecialChars || false,
        })
      : null;

    const plainPassword = generatedPassword ?? input.password;

    if (!plainPassword) {
      throw new BadRequestException(
        'A password is required unless auto_generate_password is set',
      );
    }

    const user = manager.create(User, {
      email: input.email,
      full_name: input.full_name,
      password: await bcrypt.hash(plainPassword, SALT_ROUNDS),
      phone_number: input.phone_number || null,
      // Follows the app setting, same as createUser.
      is_verified: !this.requiresEmailConfirmation(),
    });

    const savedUser = await manager.save(User, user);

    await manager
      .createQueryBuilder()
      .relation(User, 'roles')
      .of(savedUser.id)
      .add(userRole.id);

    await manager.save(UserSettings, {
      theme: SETTINGS_THEME.light,
      language: SETTINGS_LANGUAGE.fr,
      notifications_enabled: true,
      user_id: savedUser.id,
    });


    return { user: savedUser, generatedPassword };
  }

  async inviteUser(dto: InviteUserDto) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    const generatedPassword = passwordGenerator.generate({
      length: this.policy.minLength || 10,
      numbers: this.policy.requireNumbers || false,
      uppercase: this.policy.requireUppercase || false,
      lowercase: this.policy.requireLowercase || false,
      symbols: this.policy.requireSpecialChars || false,
    });

    const hashed_password = await bcrypt.hash(generatedPassword, SALT_ROUNDS);

    try {
      const manager = queryRunner.manager;

      // check if user already exists
      const existingUser = await manager.findOne(User, {
        where: { email: dto.email },
      });

      if (existingUser) {
        throw new ConflictException('User with this email already exists');
      }

      // Create user (without roles - will be added after save)
      const user = manager.create(User, {
        email: dto.email,
        full_name: dto.full_name,
        password: hashed_password,
        phone_number: dto.phone_number || null,
        // Same is_verified precedence as createUser — see its comment.
        is_verified: dto.is_verified || !this.requiresEmailConfirmation(),
        is_m2fa_enabled: dto.is_m2fa_enabled || false,
      });

      // Save user
      const savedUser = await manager.save(user);

      // Assign user role to user (only once)

      const userRole = await this.roleRepository.findOne({
        where: { name: ROLE.user },
      });

      if (!userRole) {
        throw new InternalServerErrorException(
          `Default user role "${ROLE.user}" not found in database. Please ensure roles are seeded.`,
        );
      }
      await manager
        .createQueryBuilder()
        .relation(User, 'roles')
        .of(savedUser.id)
        .add(userRole.id);

      // Create default user settings
      await manager.save(UserSettings, {
        theme: SETTINGS_THEME.light,
        language: SETTINGS_LANGUAGE.fr,
        notifications_enabled: true,
        user_id: savedUser.id,
      });

      // Create a token for the user to use for invitation link

      const expired_at = new Date(Date.now() + EXPIRED_INVITATION_LINK);

      const uuidv4 = crypto.randomUUID();

      const token_combined = `${user.id}:${uuidv4}:${Date.now()}`;

      const token = manager.create(Token, {
        user_id: savedUser.id,
        type: TOKEN_TYPE.account_invitation,
        token: token_combined,
        expires_at: expired_at,
      });

      await manager.save(token);


      await queryRunner.commitTransaction();

      // Send email with temporary credentials if password was auto-generated

      const front_env = this.configService.getOrThrow<string>('FRONTEND_URL');

      const loginLink = `${front_env}/auth/callback?token=${token_combined}&type=${TOKEN_TYPE.account_invitation}&scope=user`;

      await this.emailQueue.add(
        'invite-user',
        {
          template: EMAIL_TEMPLATES.inviteUser,
          to: dto.email,
          subject: EMAIL_SUBJECTS.inviteUser,
          context: {
            lang: 'fr' as const,
            username: dto.full_name,
            email: dto.email,
            invitationLink: loginLink,
            expiryTime: expired_at,
          } as InviteUserEmailContext,
        },
        { removeOnComplete: true },
      );
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async findRoles(query: PaginateQuery) {
    const queryBuilder = this.roleRepository
      .createQueryBuilder('role')
      .addSelect('role.description'); // select: false on the column — the
    // roles grid shows it on every card, so re-add it explicitly here.

    const result = await paginate<Role>(
      query,
      queryBuilder,
      rolesPaginateConfig,
    );
    await this.attachRoleMemberCounts(result.data);
    return result;
  }

  // loadRelationCountAndMap doesn't survive nestjs-paginate's own query
  // cloning (TypeORM's RelationCountLoader crashes on the cloned
  // queryBuilder — relationCountLoaders isn't preserved across .clone()).
  // A plain grouped count over the join table sidesteps that entirely and
  // is one cheap query regardless of page size.
  private async attachRoleMemberCounts(roles: Role[]): Promise<void> {
    if (roles.length === 0) return;

    const roleIds = roles.map((role) => role.id);
    const rows = await this.dataSource
      .createQueryBuilder()
      .select('user_roles.role_id', 'role_id')
      .addSelect('COUNT(*)', 'count')
      .from('user_roles', 'user_roles')
      .where('user_roles.role_id IN (:...roleIds)', { roleIds })
      .groupBy('user_roles.role_id')
      .getRawMany<{ role_id: string; count: string }>();

    const countByRoleId = new Map(
      rows.map((row) => [Number(row.role_id), Number(row.count)]),
    );
    for (const role of roles) {
      role.member_count = countByRoleId.get(role.id) ?? 0;
    }
  }

  async uploadUserAvatar(user_id: number, file: Express.Multer.File) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const user = await queryRunner.manager.findOne(User, {
        where: { id: user_id },
      });

      if (!user) {
        throw new NotFoundException(`User with ID ${user_id} not found`);
      }

      const existingFile = await queryRunner.manager.findOne(FileReference, {
        where: {
          entity_type: ENTITES_TYPES.USER,
          entity_id: user_id.toString(),
        },
      });

      if (existingFile) {
        await this.filesService.deleteFile(existingFile.id, queryRunner);
      }

      const fileOptions = getFileOptions(
        file,
        'users',
        ENTITES_TYPES.USER,
        user_id.toString(),
      );

      const fileRecord = await this.filesService.createFile(
        fileOptions,
        queryRunner,
      );

      await queryRunner.commitTransaction();
      return fileRecord;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async deleteUserAvatar(user_id: number) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const file = await queryRunner.manager.findOne(FileReference, {
        where: {
          entity_type: ENTITES_TYPES.USER,
          entity_id: user_id.toString(),
        },
      });

      if (!file) {
        throw new NotFoundException(
          `No avatar found for user with ID ${user_id}`,
        );
      }

      await this.filesService.deleteFile(file.id, queryRunner);
      await queryRunner.commitTransaction();

      return { message: 'User avatar deleted successfully' };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async getUserAvatar(user_id: number) {
    const file = await this.fileReferenceRepository.findOne({
      where: {
        entity_type: ENTITES_TYPES.USER,
        entity_id: user_id.toString(),
      },
    });

    if (!file) {
      throw new NotFoundException(
        `No avatar found for user with ID ${user_id}`,
      );
    }

    return await this.filesService.getFileUrlById(file.id);
  }

  async getUsersAvatars(user_ids: number[]) {
    const files = await this.fileReferenceRepository.find({
      where: {
        entity_type: ENTITES_TYPES.USER,
        entity_id: In(user_ids.map((id) => id.toString())),
      },
      select: ['id', 'entity_id'],
    });

    if (files.length === 0) {
      return {};
    }

    const fileIds = files.map((file) => file.id);
    const urls = await this.filesService.getFilesUrls(fileIds);

    const byFileId = new Map(urls.map((u) => [u.id, u.url]));
    const result: Record<string, { id: number; url: string }> = {};

    for (const file of files) {
      const url = byFileId.get(file.id);
      if (url) {
        result[file.entity_id] = { id: file.id, url };
      }
    }

    return result;
  }

  async register(dto: RegisterDto, queryRunner: QueryRunner) {
    const existingUser = await this.userRepository.findOne({
      where: { email: dto.email },
    });
    if (existingUser) {
      throw new BadRequestException('User already exists');
    }
    const hashedPassword = await bcrypt.hash(dto.password, SALT_ROUNDS);

    const manager = queryRunner.manager;
    const user = manager.create(User, {
      email: dto.email,
      password: hashedPassword,
      full_name: dto.full_name,
      phone_number: dto.phone_number || null,
    });

    const savedUser = await manager.save(user);

    const role = await this.roleRepository.findOne({
      where: { name: ROLE.user },
    });

    if (!role) {
      throw new InternalServerErrorException(
        `Default user role "${ROLE.user}" not found in database. Please ensure roles are seeded.`,
      );
    }

    await manager
      .createQueryBuilder()
      .relation(User, 'roles')
      .of(savedUser.id)
      .add(role);

    const userSettings = manager.create(UserSettings, {
      user_id: savedUser.id,
      theme: SETTINGS_THEME.light,
      language: SETTINGS_LANGUAGE.fr,
      notifications_enabled: false,
    });
    await manager.save(userSettings);


    return savedUser;
  }

  async updateUser(id: number, dto: UpdateUserDto, actor?: User) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const user = await queryRunner.manager.findOne(User, {
        where: { id },
      });

      if (!user) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }

      if (dto.status === ACCOUNT_STATUS.suspended) {
        throw new BadRequestException(
          'Cannot set account status to SUSPENDED via this method , use the suspend user endpoint instead',
        );
      }

      if (dto.status === ACCOUNT_STATUS.soft_deleted) {
        throw new BadRequestException(
          'Cannot set account status to SOFT_DELETED via this method , use the soft delete user endpoint instead',
        );
      }

      Object.assign(user, dto);
      const updatedUser = await queryRunner.manager.save(user);

      if (
        updatedUser.status &&
        this.invalidatingStatuses.has(updatedUser.status)
      ) {
        await this.invalidateUserAuthState(updatedUser.id, queryRunner);
      }

      await queryRunner.commitTransaction();

      if (actor) {
        await this.adminActivityLogService.log({
          actor_id: actor.id,
          actor_name: actor.full_name,
          actor_email: actor.email,
          action: 'resource_update',
          target_type: 'user',
          target_id: updatedUser.id,
          target_label: updatedUser.full_name,
        });
      }

      return updatedUser;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async softDeleteUser(id: number, actor?: User) {
    const user = await this.userRepository.findOne({
      where: { id: id },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.update(
        User,
        { id: id },
        { status: ACCOUNT_STATUS.soft_deleted },
      );

      await this.invalidateUserAuthState(id, queryRunner);

      await queryRunner.manager.softRemove(user);
      await queryRunner.commitTransaction();

      if (actor) {
        await this.adminActivityLogService.log({
          actor_id: actor.id,
          actor_name: actor.full_name,
          actor_email: actor.email,
          action: 'member_removed',
          target_type: 'user',
          target_id: user.id,
          target_label: user.full_name,
        });
      }
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async restoreUser(id: number, actor?: User) {
    const user = await this.userRepository.findOne({
      where: { id: id },
      withDeleted: true,
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.restore(User, id);
      await queryRunner.manager.update(
        User,
        { id: id },
        { status: ACCOUNT_STATUS.active },
      );

      await queryRunner.commitTransaction();

      if (actor) {
        await this.adminActivityLogService.log({
          actor_id: actor.id,
          actor_name: actor.full_name,
          actor_email: actor.email,
          // No dedicated "restore" action in the enum — resource_update
          // plus the message is what distinguishes it from an ordinary
          // field edit, same convention as AppConfigService's
          // maintenance-toggle messages.
          action: 'resource_update',
          target_type: 'user',
          target_id: user.id,
          target_label: user.full_name,
          message: 'account_restored',
        });
      }
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  // Permanently deletes a user row. Session/auth artifacts (sessions,
  // tokens, refresh_tokens, otp_tokens, m2fa, oauth_accounts,
  // notifications, addresses) all have onDelete: 'CASCADE' on their User
  // FK already, so a plain repository delete cleans those up. If you add a
  // business record that must outlive its author (orders, invoices…),
  // refuse the delete here while such rows exist.
  async hardDeleteUser(id: number, actor?: User) {
    const user = await this.userRepository.findOne({
      where: { id },
      withDeleted: true,
    });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    // A hard delete has to clean up the user's own FileReference row (+ S3
    // object) too, or the avatar is left orphaned in storage forever.
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const avatar = await queryRunner.manager.findOne(FileReference, {
        where: {
          entity_type: ENTITES_TYPES.USER,
          entity_id: id.toString(),
        },
      });

      if (avatar) {
        await this.filesService.deleteFile(avatar.id, queryRunner);
      }

      await queryRunner.manager.delete(User, id);
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'resource_delete',
        target_type: 'user',
        target_id: id,
        target_label: user.full_name,
        message: 'account_deleted_permanently',
      });
    }
  }

  // ────────────────────────────── Bulk actions ─────────────────────────
  // Same pattern as ProductsService.runBulk — every users/bulk/* endpoint
  // reuses the exact single-item method the per-row admin UI action
  // already calls, one id at a time, so a batch can partially succeed
  // instead of one blocked id (e.g. a customer with order history) taking
  // the rest of the selection down with it.
  private async runBulk(
    ids: number[],
    action: (id: number) => Promise<unknown>,
  ): Promise<BulkActionResult> {
    const succeeded: number[] = [];
    const failed: { id: number; reason: string }[] = [];

    for (const id of ids) {
      try {
        await action(id);
        succeeded.push(id);
      } catch (error) {
        failed.push({
          id,
          reason:
            error instanceof HttpException
              ? this.extractHttpExceptionMessage(error)
              : error instanceof Error
                ? error.message
                : 'Unknown error',
        });
      }
    }

    return { succeeded, failed };
  }

  private extractHttpExceptionMessage(error: HttpException): string {
    const response = error.getResponse();
    if (typeof response === 'string') return response;
    const message = (response as { message?: string | string[] })?.message;
    return Array.isArray(message)
      ? message.join(' ')
      : (message ?? error.message);
  }

  // The bulk routes intentionally skip UserLevelGuard (see
  // UsersController's own comment — it reads request.params.id, which
  // doesn't exist for a body-array bulk call), which otherwise is what
  // stops (a) a lower-privileged actor from touching a staff account and
  // (b) an actor from targeting themselves. Without *some* check here,
  // the customers/members bulk endpoints could be pointed at any user id
  // — including the actor's own account, or a customer id on the members
  // routes and vice versa — with no protection at all (nothing about the
  // URL or DTO ties a route to "customers only"/"members only", that's
  // purely a frontend convention). Each id is still resolved through
  // runBulk individually, so one rejected id in a batch only fails that
  // one id, not the rest of the selection.
  //
  // 'customer' scope: target must NOT have an internal role.
  // 'member' scope: target MUST have an internal role, and — since
  // UserLevelGuard can't run here — the same privilege-level comparison
  // it would otherwise enforce is re-checked by hand (an actor can't
  // bulk-act on a staff account at or above their own max role level).
  private async assertBulkTarget(
    id: number,
    actor: User,
    scope: 'customer' | 'member',
  ): Promise<void> {
    if (id === actor.id) {
      throw new ForbiddenException(
        'You cannot include your own account in a bulk action.',
      );
    }

    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['roles'],
      withDeleted: true,
    });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    const isInternal = hasInternalRole(user.roles);

    if (scope === 'customer' && isInternal) {
      throw new ForbiddenException(
        `User ${id} has an internal/staff role, bulk customer actions cannot target it. Use Team & Roles instead.`,
      );
    }

    if (scope === 'member') {
      if (!isInternal) {
        throw new ForbiddenException(
          `User ${id} is a customer account, not a staff member. Bulk member actions cannot target it.`,
        );
      }

      const actorMaxLevel = getMaxRoleLevel(actor.roles);
      const targetMaxLevel = getMaxRoleLevel(user.roles);
      if (actorMaxLevel <= targetMaxLevel) {
        throw new ForbiddenException(
          `You cannot modify users with level ${targetMaxLevel} or higher. Your level: ${actorMaxLevel}`,
        );
      }
    }
  }

  async bulkSoftDelete(
    ids: number[],
    actor: User,
    scope: 'customer' | 'member' = 'customer',
  ): Promise<BulkActionResult> {
    return await this.runBulk(ids, async (id) => {
      await this.assertBulkTarget(id, actor, scope);
      return await this.softDeleteUser(id, actor);
    });
  }

  async bulkRestore(
    ids: number[],
    actor: User,
    scope: 'customer' | 'member' = 'customer',
  ): Promise<BulkActionResult> {
    return await this.runBulk(ids, async (id) => {
      await this.assertBulkTarget(id, actor, scope);
      return await this.restoreUser(id, actor);
    });
  }

  async bulkHardDelete(
    ids: number[],
    actor: User,
    scope: 'customer' | 'member' = 'customer',
  ): Promise<BulkActionResult> {
    return await this.runBulk(ids, async (id) => {
      await this.assertBulkTarget(id, actor, scope);
      return await this.hardDeleteUser(id, actor);
    });
  }

  async suspendUser(id: number, dto: SuspendUserDto, actor?: User) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const user = await queryRunner.manager.findOne(User, {
        where: { id },
      });

      if (!user) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }
      user.status = ACCOUNT_STATUS.suspended;
      user.suspended_at = new Date();
      user.suspension_ends_at = dto.is_permanent
        ? null
        : dto.suspension_ends_at;
      user.suspension_reason = dto.reason || null;
      await queryRunner.manager.save(user);

      await this.invalidateUserAuthState(id, queryRunner);

      await queryRunner.commitTransaction();

      if (actor) {
        await this.adminActivityLogService.log({
          actor_id: actor.id,
          actor_name: actor.full_name,
          actor_email: actor.email,
          action: 'member_suspended',
          target_type: 'user',
          target_id: user.id,
          target_label: user.full_name,
          message: 'account_suspended',
          metadata: dto.reason ? { params: { reason: dto.reason } } : null,
        });
      }
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async unsuspendUser(id: number, actor?: User) {
    const user = await this.userRepository.findOne({
      where: { id: id },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    user.status = ACCOUNT_STATUS.active;
    user.suspended_at = null;
    user.suspension_ends_at = null;
    user.suspension_reason = null;
    await this.userRepository.save(user);

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'member_unsuspended',
        target_type: 'user',
        target_id: user.id,
        target_label: user.full_name,
      });
    }
  }

  /**
   * Changes which role(s) a team member holds. `UserLevelGuard` on the
   * controller already refuses to touch a target at or above the actor's
   * own level and blocks self-edits — this adds the other half: the
   * actor also can't hand out a role that's itself at or above their own
   * level, or a level-50 admin could grant someone (including a second
   * account of their own) super_admin and instantly escalate. Same rule,
   * same wording, as inviteBackoffice's own grant-time check above.
   */
  async assignUserRoles(id: number, role_ids: number[], actor?: User) {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['roles'],
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    const newRoles = await this.roleRepository.findBy({ id: In(role_ids) });
    const existingRoleIds = newRoles.map((role) => role.id);
    const missingRoleIds = role_ids.filter(
      (roleId) => !existingRoleIds.includes(roleId),
    );

    if (missingRoleIds.length > 0) {
      throw new NotFoundException(
        `The following roles do not exist: ${missingRoleIds.join(', ')}`,
      );
    }

    if (actor) {
      const actorMaxLevel = getMaxRoleLevel(actor.roles);
      const disallowedRoles = newRoles.filter(
        (role) => role.level >= actorMaxLevel,
      );
      if (disallowedRoles.length > 0) {
        throw new ForbiddenException(
          `You cannot assign the following role(s), which are at or above your own level (${actorMaxLevel}): ${disallowedRoles
            .map((role) => role.label ?? role.name)
            .join(', ')}`,
        );
      }
    }

    const previousRoleLabels = (user.roles ?? [])
      .map((role) => role.label ?? role.name)
      .join(', ');

    user.roles = newRoles;
    await this.userRepository.save(user);

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'role_change',
        target_type: 'user',
        target_id: user.id,
        target_label: user.full_name,
        message: 'roles_changed',
        metadata: {
          params: {
            from: previousRoleLabels,
            to: newRoles.map((role) => role.label ?? role.name).join(', '),
          },
        },
      });
    }

    return await this.userRepository.findOne({
      where: { id: user.id },
      relations: ['roles'],
    });
  }

  async resetUserPassword(id: number, dto: ResetUserPasswordDto, actor?: User) {
    const user = await this.userRepository.findOne({
      where: { id: id },
      relations: ['roles'],
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    const isInternal = hasInternalRole(user.roles);
    const passwordPolicy = isInternal
      ? this.appConfigService.getBackofficePasswordRequirements()
      : this.policy;

    let hashed_password: string;
    let generatedPassword: string | null = null;

    if (dto.auto_generate_password) {
      generatedPassword = passwordGenerator.generate({
        length: passwordPolicy.minLength || 10,
        numbers: passwordPolicy.requireNumbers || false,
        uppercase: passwordPolicy.requireUppercase || false,
        lowercase: passwordPolicy.requireLowercase || false,
        symbols: passwordPolicy.requireSpecialChars || false,
      });

      hashed_password = await bcrypt.hash(generatedPassword, SALT_ROUNDS);
    } else {
      if (isInternal) {
        this.appConfigService.assertBackofficePassword(dto.new_password);
      }

      hashed_password = await bcrypt.hash(dto.new_password, SALT_ROUNDS);
    }

    // update(), not save(user) — user was loaded with relations: ['roles']
    // (needed for hasInternalRole above), and save() on an entity carrying
    // a loaded ManyToMany relation always re-syncs the join table against
    // it, which fails with a duplicate key on the existing user_roles rows.
    await this.userRepository.update(
      { id: user.id },
      {
        password: hashed_password,
        // Defaults to true (not just omitted-is-truthy): an admin-set or
        // auto-generated password is one the account holder didn't choose
        // either way, so forcing a change on next login is the safer
        // default rather than something they have to remember to ask for.
        password_reset_required: dto.force_password_change ?? true,
      },
    );

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'password_change',
        target_type: 'user',
        target_id: user.id,
        target_label: user.full_name,
        message: 'password_reset_by_admin',
      });
    }

    if (dto.auto_generate_password && generatedPassword) {
      const loginLink = this.configService.getOrThrow<string>('FRONTEND_URL');

      await this.emailQueue.add(
        'user-password-reset-generated',
        {
          // Was EMAIL_TEMPLATES.userCreated — that template's copy says
          // "your account has been created", which is wrong and confusing
          // for an existing member whose password was just reset by an
          // admin. This dedicated template says exactly that instead, so
          // the email itself doubles as the "your password was reset"
          // notification (see PasswordResetByAdminEmailContext).
          template: EMAIL_TEMPLATES.passwordResetByAdmin,
          to: user.email,
          subject: EMAIL_SUBJECTS.passwordResetByAdmin,
          context: {
            lang: 'fr' as const,
            username: user.full_name,
            email: user.email,
            temporaryPassword: generatedPassword,
            loginLink,
          },
        },
        { removeOnComplete: true },
      );

      return {
        message:
          'Password reset successful and temporary password sent by email',
      };
    }

    await this.emailQueue.add(
      'user-password-changed',
      {
        template: EMAIL_TEMPLATES.passwordChanged,
        to: user.email,
        subject: EMAIL_SUBJECTS.passwordChanged,
        context: {
          lang: 'fr' as const,
          username: user.full_name,
          changedAt: new Date().toISOString(),
        },
      },
      { removeOnComplete: true },
    );

    return {
      message: 'Password reset successful',
    };
  }

  // Team & Roles' member list — backoffice staff only. Mirrors
  // findCustomers' EXISTS/NOT EXISTS pair: that one excludes anyone with an
  // internal role, this one requires at least one, so a plain customer can
  // never show up in the Members list (and vice versa).
  async findUsers(query: PaginateQuery, dto: OptionUserAdminDto) {
    const relations: string[] = [];

    if (dto.include_roles) {
      relations.push('roles');
    }
    if (dto.include_settings) {
      relations.push('settings');
    }

    if (dto.include_oauth_accounts) {
      relations.push('oauth_accounts');
    }
    if (dto.include_sessions) {
      relations.push('sessions');
    }

    const queryBuilder = this.userRepository.createQueryBuilder('user').where(
      `EXISTS (
          SELECT 1 FROM user_roles ur
          INNER JOIN roles r ON r.id = ur.role_id
          WHERE ur.user_id = user.id AND r.is_internal = true
        )`,
    );

    if (dto.include_deleted) {
      queryBuilder.withDeleted();
    }

    return await paginate<User>(query, queryBuilder, {
      ...usersPaginateConfig,
      relations,
    });
  }

  // Customers = users with no internal (backoffice) role at all. Team &
  // Roles' member list already reuses findUsers/GET /users for backoffice
  // staff; this is the storefront-facing counterpart, kept as its own
  // queryBuilder-backed method rather than a flag on findUsers so neither
  // path risks the other's filtering by accident.
  async findCustomers(query: PaginateQuery, dto: OptionUserAdminDto) {
    const relations: string[] = [];
    if (dto.include_settings) relations.push('settings');

    const queryBuilder = this.userRepository.createQueryBuilder('user').where(
      `NOT EXISTS (
          SELECT 1 FROM user_roles ur
          INNER JOIN roles r ON r.id = ur.role_id
          WHERE ur.user_id = user.id AND r.is_internal = true
        )`,
    );

    if (dto.include_deleted) {
      queryBuilder.withDeleted();
    }

    return paginate<User>(query, queryBuilder, {
      ...usersPaginateConfig,
      relations,
    });
  }

  // Counts for the customer segment cards — pure COUNT queries scoped to
  // customers only (users with no internal role). Based on account
  // lifecycle only; extend with your own domain metrics as needed.
  async getCustomerSegmentsSummary() {
    const customerScoped = () =>
      this.userRepository.createQueryBuilder('user').where(
        `NOT EXISTS (
          SELECT 1 FROM user_roles ur
          INNER JOIN roles r ON r.id = ur.role_id
          WHERE ur.user_id = user.id AND r.is_internal = true
        )`,
      );

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [newCustomers, activeCustomers, inactiveCustomers, unverified] =
      await Promise.all([
        customerScoped()
          .andWhere('user.created_at >= :thirtyDaysAgo', { thirtyDaysAgo })
          .getCount(),
        customerScoped()
          .andWhere('user.last_login_at >= :thirtyDaysAgo', { thirtyDaysAgo })
          .getCount(),
        customerScoped()
          .andWhere(
            '(user.last_login_at IS NULL OR user.last_login_at < :sixMonthsAgo)',
            { sixMonthsAgo },
          )
          .getCount(),
        customerScoped().andWhere('user.is_verified = false').getCount(),
      ]);

    return {
      new: newCustomers,
      active: activeCustomers,
      inactive: inactiveCustomers,
      unverified,
    };
  }

  async findUserByEmail(email: string) {
    const user = await this.userRepository.findOne({
      where: { email: email },
      select: { password: true },
      relations: ['roles'],
    });

    return user;
  }

  async findUserById(id: number, dto: OptionUserAdminDto) {
    const relations: string[] = [];

    if (dto.include_roles) {
      relations.push('roles');
    }

    if (dto.include_settings) {
      relations.push('settings');
    }

    if (dto.include_sessions) {
      relations.push('sessions');
    }

    if (dto.include_oauth_accounts) {
      relations.push('oauth_accounts');
    }

    if (dto.include_address) {
      relations.push('addresses');
    }

    const user = await this.userRepository.findOne({
      where: { id: id },
      relations: relations,
      withDeleted: true,
    });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return user;
  }

  async me(user_id: number, dto: OptionUserDto) {
    const relations: string[] = [];

    if (dto.include_roles) {
      relations.push('roles');
    }

    if (dto.include_settings) {
      relations.push('settings');
    }

    if (dto.include_sessions) {
      relations.push('sessions');
    }

    if (dto.include_oauth_accounts) {
      relations.push('oauth_accounts');
    }

    if (dto.include_address) {
      relations.push('addresses');
    }

    const user = await this.userRepository.findOne({
      where: { id: user_id },
      relations: relations,
    });

    // on_boarding_completed is a plain column on User, so it ships with
    // every /auth/me without joining settings.
    return user;
  }

  async updateMe(user_id: number, dto: UpdateUserMeDto) {
    const user = await this.userRepository.findOne({
      where: { id: user_id },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${user_id} not found`);
    }

    Object.assign(user, dto);
    return await this.userRepository.save(user);
  }

  async softDeleteMe(user_id: number) {
    const user = await this.userRepository.findOne({
      where: { id: user_id },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${user_id} not found`);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.update(
        User,
        { id: user_id },
        { status: ACCOUNT_STATUS.soft_deleted },
      );

      await this.invalidateUserAuthState(user_id, queryRunner);

      await queryRunner.manager.softRemove(user);
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async restoreMe(user_id: number) {
    const user = await this.userRepository.findOne({
      where: { id: Number(user_id) },
      withDeleted: true,
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${user_id} not found`);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await queryRunner.manager.restore(User, user_id);
      await queryRunner.manager.update(
        User,
        { id: Number(user_id) },
        { status: ACCOUNT_STATUS.active },
      );
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async deactivateMe(user_id: number) {
    const user = await this.userRepository.findOne({
      where: { id: user_id },
      withDeleted: true,
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${user_id} not found`);
    }

    if (user.deleted_at || user.status === ACCOUNT_STATUS.soft_deleted) {
      throw new BadRequestException('Cannot deactivate a deleted account');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.update(
        User,
        { id: user_id },
        { status: ACCOUNT_STATUS.deactivated },
      );

      await this.invalidateUserAuthState(user_id, queryRunner);

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async activateMe(user_id: number) {
    const user = await this.userRepository.findOne({
      where: { id: user_id },
      withDeleted: true,
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${user_id} not found`);
    }

    if (user.deleted_at || user.status === ACCOUNT_STATUS.soft_deleted) {
      throw new BadRequestException('Cannot activate a deleted account');
    }

    await this.userRepository.update(
      { id: user_id },
      { status: ACCOUNT_STATUS.active },
    );
  }

  async updateUserSettingsMe(user_id: number, dto: UpdateUserSettingsMeDto) {
    const user = await this.userRepository.findOne({
      where: { id: user_id },
      relations: ['settings'],
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${user_id} not found`);
    }

    Object.assign(user.settings, dto);
    // Returned, not just saved: the PATCH response is what the client
    // caches, and answering with an empty body made every save clobber
    // the cached settings with undefined.
    return await this.userSettingsRepository.save(user.settings);
  }

  async updateUserSettings(user_id: number, dto: UpdateUserSettingsDto) {
    const user = await this.userRepository.findOne({
      where: { id: user_id },
      relations: ['settings'],
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${user_id} not found`);
    }

    Object.assign(user.settings, dto);
    return await this.userSettingsRepository.save(user.settings);
  }

  async createOAuthUser(profile: OAuthProfile) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;
      const user = manager.create(User, {
        email: profile.email,
        full_name: profile.first_name + ' ' + profile.last_name,
        is_verified: profile.email_verified || false,
        password: '',
      });

      const savedUser = await manager.save(user);

      // Create default user settings
      const userSettings = manager.create(UserSettings, {
        user_id: savedUser.id,
        theme: SETTINGS_THEME.light,
        language: SETTINGS_LANGUAGE.fr,
        notifications_enabled: false,
      });


      // Role is keyed by `name`, not `code` — there is no `code` column on
      // the entity, so this threw "column role.code does not exist" and
      // OAuth sign-up could never create a user. Matches how register()
      // and createUser() have always looked the same role up.
      const role = await this.roleRepository.findOne({
        where: { name: ROLE.user },
      });

      if (!role) {
        throw new InternalServerErrorException(
          `Default user role "${ROLE.user}" not found in database. Please ensure roles are seeded.`,
        );
      }

      await manager
        .createQueryBuilder()
        .relation(User, 'roles')
        .of(savedUser.id)
        .add(role);

      await manager.save(userSettings);

      const oauthAccount = manager.create(OAuthAccount, {
        user_id: savedUser.id,
        provider: profile.provider,
        provider_account_id: profile.provider_id,
        provider_email: profile.email,
        provider_data: profile.raw_data,
        last_used_at: new Date(),
      });

      await manager.save(oauthAccount);

      await queryRunner.commitTransaction();

      // Populated AFTER the last save, never before: assigning a relation
      // onto an entity that is then save()d makes TypeORM re-sync that
      // relation, which re-inserts the join row .relation().add() already
      // wrote and trips user_roles' (user_id, role_id) primary key.
      //
      // These are in-memory only, purely so the returned payload is
      // accurate — both rows are already persisted above. `roles`
      // especially matters: the storefront reads it to tell a customer
      // from a staff account, so a fresh social sign-up would otherwise
      // match neither.
      //
      // (The redundant second save of `savedUser` that used to sit here
      // is gone — nothing on the user itself had changed since it was
      // first saved; it existed only to attach these two relations.)
      savedUser.roles = [role];
      savedUser.oauth_accounts = [oauthAccount];

      return savedUser;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw new InternalServerErrorException(
        `Failed to create user: ${error.message}`,
      );
    } finally {
      await queryRunner.release();
    }
  }

  async linkOAuthAccount(user_id: number, profile: OAuthProfile) {
    const user = await this.userRepository.findOne({ where: { id: user_id } });
    if (!user) {
      throw new NotFoundException(`User with ID ${user_id} not found`);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;
      const oauthAccount = manager.create(OAuthAccount, {
        user_id,
        provider: profile.provider,
        provider_account_id: profile.provider_id,
        provider_email: profile.email,
        provider_data: profile.raw_data,
        last_used_at: new Date(),
      });

      await manager.save(oauthAccount);

      await queryRunner.commitTransaction();
      return oauthAccount;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw new InternalServerErrorException(
        `Failed to link OAuth account: ${error.message}`,
      );
    } finally {
      await queryRunner.release();
    }
  }

  async getUserSettingsMe(user_id: number) {
    const user = await this.userSettingsRepository.findOne({
      where: { user_id: user_id },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${user_id} not found`);
    }

    return user;
  }

  // ───── Onboarding ─────────────────────────────────────────────────
  // Status and timestamps are server-owned. A client sends answers; when
  // the flow was triggered, resolved or edited is decided here, so no
  // caller can claim a completed flow it never ran or back-date one.

  private async loadSettingsOrThrow(user_id: number): Promise<UserSettings> {
    const settings = await this.userSettingsRepository.findOne({
      where: { user_id },
    });

    if (!settings) {
      throw new NotFoundException(
        `Settings for user with ID ${user_id} not found`,
      );
    }

    return settings;
  }

  async getMyOnboarding(user_id: number): Promise<OnboardingState | null> {
    const settings = await this.loadSettingsOrThrow(user_id);
    return settings.onboarding;
  }

  /**
   * Records that the flow was shown. Idempotent: once any state exists
   * this returns it untouched, so a refresh mid-flow can't overwrite the
   * original triggered_at (or, worse, reset a resolved flow back to
   * `triggered`).
   */
  async triggerMyOnboarding(user_id: number): Promise<OnboardingState> {
    const settings = await this.loadSettingsOrThrow(user_id);

    if (settings.onboarding) return settings.onboarding;

    settings.onboarding = {
      status: ONBOARDING_STATUS.triggered,
      triggered_at: new Date().toISOString(),
      resolved_at: null,
      updated_at: null,
      answers: {},
    };

    await this.userSettingsRepository.save(settings);
    return settings.onboarding;
  }

  /**
   * Completes or skips the flow — a one-way transition.
   *
   * Already resolved? Returns the existing state unchanged rather than
   * re-stamping it. That's the guarantee that matters here: replaying this
   * call cannot move resolved_at forward, flip a `completed` into a
   * `skipped`, or overwrite real answers with empty ones. Changing the
   * answers afterwards is a separate, explicit operation
   * (updateMyOnboardingAnswers).
   */
  async resolveMyOnboarding(
    user_id: number,
    status:
      | typeof ONBOARDING_STATUS.completed
      | typeof ONBOARDING_STATUS.skipped,
    answers: OnboardingAnswersDto,
  ): Promise<OnboardingState> {
    const settings = await this.loadSettingsOrThrow(user_id);
    const existing = settings.onboarding;

    if (
      existing &&
      (existing.status === ONBOARDING_STATUS.completed ||
        existing.status === ONBOARDING_STATUS.skipped)
    ) {
      return existing;
    }

    const now = new Date().toISOString();
    settings.onboarding = {
      status,
      // Preserved when the flow was already shown, so "first offered" is
      // not lost by finishing it later.
      triggered_at: existing?.triggered_at ?? now,
      resolved_at: now,
      updated_at: null,
      answers: answers.answers ?? {},
    };

    // One transaction: User.on_boarding_completed is a denormalized copy
    // of "this flow is resolved", and the two must never disagree. This is
    // the only place that resolves onboarding, so this is the only place
    // that has to keep them together.
    await this.dataSource.transaction(async (manager) => {
      await manager.save(UserSettings, settings);
      await manager.update(
        User,
        { id: user_id },
        { on_boarding_completed: true },
      );
    });

    return settings.onboarding;
  }

  /**
   * Edits the answers of an already-resolved flow (from the account
   * pages).
   *
   * Keeps status, triggered_at and resolved_at as they were and stamps
   * updated_at instead, so an edit is visibly a different event from the
   * original resolution.
   */
  async updateMyOnboardingAnswers(
    user_id: number,
    answers: OnboardingAnswersDto,
  ): Promise<OnboardingState> {
    const settings = await this.loadSettingsOrThrow(user_id);
    const existing = settings.onboarding;

    if (!existing) {
      throw new BadRequestException(
        'Onboarding has not been completed yet for this user',
      );
    }

    settings.onboarding = {
      ...existing,
      answers: answers.answers ?? existing.answers,
      updated_at: new Date().toISOString(),
    };

    await this.userSettingsRepository.save(settings);
    return settings.onboarding;
  }

  // ───── User Addresses ─────────────────────────────────────────────

  async createUserAddress(user_id: number, dto: CreateUserAddressDto) {
    const user = await this.userRepository.findOne({
      where: { id: user_id },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${user_id} not found`);
    }

    await this.assertAddressLimit(user_id);

    // If setting as default, unset other default addresses
    if (dto.is_default) {
      await this.userAddressRepository.update(
        { user_id: user_id, is_default: true },
        { is_default: false },
      );
    }

    const address = this.userAddressRepository.create({
      user_id,
      ...dto,
    });

    return await this.userAddressRepository.save(address);
  }

  async getUserAddress(user_id: number, query: PaginateQuery) {
    const qb = this.userAddressRepository.createQueryBuilder('address');

    qb.where('address.user_id = :user_id', { user_id });

    return await paginate(query, qb, userAddressPaginateConfig);
  }

  async getUserAddressById(user_id: number, address_id: number) {
    const address = await this.userAddressRepository.findOne({
      where: { id: address_id, user_id },
    });

    if (!address) {
      throw new NotFoundException(
        `Address with ID ${address_id} not found for user ${user_id}`,
      );
    }

    return address;
  }

  async updateUserAddress(
    user_id: number,
    address_id: number,
    dto: UpdateUserAddressDto,
  ) {
    const address = await this.userAddressRepository.findOne({
      where: { id: address_id, user_id },
    });

    if (!address) {
      throw new NotFoundException(
        `Address with ID ${address_id} not found for user ${user_id}`,
      );
    }

    // If setting as default, unset other default addresses
    if (dto.is_default) {
      await this.userAddressRepository.update(
        { user_id, is_default: true, id: Not(address_id) },
        { is_default: false },
      );
    }

    Object.assign(address, dto);
    return await this.userAddressRepository.save(address);
  }

  async deleteUserAddress(user_id: number, address_id: number) {
    const address = await this.userAddressRepository.findOne({
      where: { id: address_id, user_id },
    });

    if (!address) {
      throw new NotFoundException(
        `Address with ID ${address_id} not found for user ${user_id}`,
      );
    }

    await this.userAddressRepository.remove(address);
    return { message: 'Address deleted successfully' };
  }

  private async assertAddressLimit(user_id: number): Promise<void> {
    const MAX_ADDRESSES = this.configService.get<number>(
      'USER_MAX_ADDRESSES',
      5,
    );

    const count = await this.userAddressRepository.count({
      where: { user_id },
    });

    if (count >= MAX_ADDRESSES) {
      throw new BadRequestException(
        `Address limit reached. A user can have at most ${MAX_ADDRESSES} addresses.`,
      );
    }
  }

  async createRole(dto: CreateRoleDto, actor?: User) {
    const role = await this.roleRepository.save({
      ...dto,
      is_internal: true,
      level: 0,
    });

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'role_created',
        target_type: 'role',
        target_id: role.id,
        target_label: role.label ?? role.name,
      });
    }

    return role;
  }

  async updateRole(id: number, dto: UpdateRoleDto, actor?: User) {
    const role = await this.roleRepository.findOne({ where: { id } });

    if (!role) {
      throw new NotFoundException(`Role with ID ${id} not found`);
    }

    Object.assign(role, dto);
    const updated = await this.roleRepository.save(role);

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'role_change',
        target_type: 'role',
        target_id: updated.id,
        target_label: updated.label ?? updated.name,
      });
    }

    return updated;
  }

  async deleteRole(id: number, dto: DeleteRoleDto, actor?: User) {
    const role = await this.roleRepository.findOne({ where: { id } });

    if (!role) {
      throw new NotFoundException(`Role with ID ${id} not found`);
    }

    if (role.is_system) {
      throw new ForbiddenException(
        `Cannot delete "${role.label ?? role.name}", it's a built-in system role.`,
      );
    }

    // Reassign every member of this role to a replacement, before deleting it.
    const affectedUsers = await this.userRepository
      .createQueryBuilder('user')
      .innerJoin('user.roles', 'role', 'role.id = :roleId', { roleId: role.id })
      .getMany();

    if (affectedUsers.length > 0) {
      if (!dto.replacement_role_id) {
        throw new BadRequestException(
          `${affectedUsers.length} member(s) currently have this role. Provide replacement_role_id to reassign them before deleting.`,
        );
      }

      const replacementRole = await this.roleRepository.findOne({
        where: { id: dto.replacement_role_id },
      });

      if (!replacementRole) {
        throw new NotFoundException(
          `Replacement role with ID ${dto.replacement_role_id} not found`,
        );
      }

      // `.of(<user ids>)` — was previously `.of(role.id)`, which mistakenly
      // treated the ROLE's id as a USER id, inserting a bogus (user_id,
      // role_id) row that either violated the users FK or, worse, silently
      // reassigned an unrelated user who happened to share that numeric id.
      await this.userRepository
        .createQueryBuilder()
        .relation(User, 'roles')
        .of(affectedUsers.map((user) => user.id))
        .add(replacementRole.id);
    }

    await this.roleRepository.remove(role);

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'role_deleted',
        target_type: 'role',
        target_id: id,
        target_label: role.label ?? role.name,
      });
    }
  }

  async getRoleById(id: number) {
    const role = await this.roleRepository
      .createQueryBuilder('role')
      .addSelect('role.description') // select: false on the column — the
      // edit form needs it prefilled, so re-add it explicitly here.
      .where('role.id = :id', { id })
      .getOne();

    if (!role) {
      throw new NotFoundException(`Role with ID ${id} not found`);
    }

    await this.attachRoleMemberCounts([role]);
    return role;
  }
}
