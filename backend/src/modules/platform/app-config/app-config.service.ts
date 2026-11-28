import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { AppConfig } from './entities/app-config.entity';
import { ConfigService } from '@nestjs/config';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { Redis } from 'ioredis';
import {
  REDIS_CLIENT,
  REDIS_SUBSCRIBER,
} from 'src/modules/integrations/redis/constant/redis.constant';
import { UpdateAppConfigDto } from './dto/update-app-config.dto';
import { FilesService } from '../files/files.service';
import { FileReference } from '../files/entities/file.entity';
import { ENTITES_TYPES } from '../files/types/files.types';
import { getFileOptions } from 'src/common/utils/file.utils';
import { UpdateAppConfigSecurityDto } from './dto/update-app-config-security.dto';
import { UpdateAppConfigNotificationsDto } from './dto/update-app-config-notifications.dto';
import { UpdateAppConfigMaintenanceDto } from './dto/update-app-config-maintenance.dto';
import {
  getUnmetPasswordRequirements,
  resolveBackofficePasswordRequirements,
  type BackofficePasswordPolicy,
  type PasswordPolicyRequirements,
} from './types/app-config.types';
import { AdminActivityLogService } from 'src/modules/identity/admin-activity-log/admin-activity-log.service';
import type { ActivityLogMessage } from 'src/modules/identity/admin-activity-log/types/activity-log-message';
import type { User } from 'src/modules/identity/users/entities/user.entity';

const CONFIG_RELOAD_CHANNEL = 'config:reload';

@Injectable()
export class AppConfigService implements OnModuleInit {
  private config: AppConfig;
  private readonly logger = new Logger(AppConfigService.name);

  constructor(
    @InjectRepository(AppConfig)
    private readonly configRepository: Repository<AppConfig>,
    @Inject(REDIS_CLIENT) private readonly publisher: Redis,
    @Inject(REDIS_SUBSCRIBER) private readonly subscriber: Redis,
    @InjectRepository(FileReference)
    private readonly fileRefRepository: Repository<FileReference>,
    private readonly filesService: FilesService,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly adminActivityLogService: AdminActivityLogService,
  ) {}

  async onModuleInit() {
    await this.loadConfig();
    await this.subscribeToReload();
  }

  private async loadConfig() {
    let config = await this.configRepository.findOneBy({ id: 1 });
    if (!config) {
      config = await this.configRepository.save(
        this.configRepository.create({ id: 1 }),
      );
    }
    this.config = config;
    this.logger.log('App config loaded into memory');
  }

  private async subscribeToReload() {
    await this.subscriber.subscribe(CONFIG_RELOAD_CHANNEL);
    this.subscriber.on('message', async (channel: string) => {
      if (channel === CONFIG_RELOAD_CHANNEL) {
        this.logger.log('Reload signal received — reloading config...');
        await this.loadConfig();
      }
    });
  }

  getConfig(): AppConfig {
    return this.config;
  }

  /**
   * Concrete requirements behind the currently-active
   * `backoffice_password_policy` (admin-configurable via
   * updateSecurityConfig/PATCH config/security). This is the single
   * source of truth for "what does a backoffice password have to look
   * like" — callers should not read `backoffice_password_policy` directly.
   */
  getBackofficePasswordRequirements(): PasswordPolicyRequirements {
    return resolveBackofficePasswordRequirements(
      this.config.backoffice_password_policy as BackofficePasswordPolicy,
    );
  }

  /**
   * Same idea, for customer-facing passwords (register, change/reset
   * password) — IsPasswordPolicy reads these same env vars directly.
   * Exposed via getPublicConfig() so a register form can render a live
   * requirements checklist.
   */
  getCustomerPasswordRequirements(): PasswordPolicyRequirements {
    return {
      minLength: this.configService.getOrThrow<number>('PASSWORD_MIN_LENGTH'),
      requireUppercase: this.configService.getOrThrow<boolean>(
        'PASSWORD_REQUIRE_UPPERCASE',
      ),
      requireLowercase: this.configService.getOrThrow<boolean>(
        'PASSWORD_REQUIRE_LOWERCASE',
      ),
      requireNumbers: this.configService.getOrThrow<boolean>(
        'PASSWORD_REQUIRE_NUMBERS',
      ),
      requireSpecialChars: this.configService.getOrThrow<boolean>(
        'PASSWORD_REQUIRE_SPECIAL_CHARS',
      ),
    };
  }

  /** snake_case, wire-shaped version of a PasswordPolicyRequirements —
   * shared by both password_policy and backoffice_password_policy in
   * getPublicConfig() below. */
  private toWirePasswordPolicy(requirements: PasswordPolicyRequirements) {
    return {
      min_length: requirements.minLength,
      require_uppercase: requirements.requireUppercase,
      require_lowercase: requirements.requireLowercase,
      require_numbers: requirements.requireNumbers,
      require_special_chars: requirements.requireSpecialChars,
    };
  }

  /**
   * Enforces the active backoffice password policy against `password`.
   * Callers are responsible for only invoking this for internal
   * (backoffice) users — customer accounts are never subject to this
   * policy. Throws BadRequestException with an itemized message on
   * failure; does nothing on success.
   */
  assertBackofficePassword(password: string): void {
    const requirements = this.getBackofficePasswordRequirements();
    const unmet = getUnmetPasswordRequirements(password, requirements);

    if (unmet.length > 0) {
      throw new BadRequestException(
        `Password does not meet the backoffice security policy, it must contain ${unmet.join(', ')}.`,
      );
    }
  }

  /**
   * Whether Turnstile should actually be enforced right now — the toggle
   * alone isn't enough: with no site key configured the widget can't
   * render, so requiring a token server-side would just lock everyone
   * out. Shared by getPublicConfig() (whether to expose the widget) and
   * every caller that verifies a token (AuthService), so
   * the two can never disagree about whether Turnstile is "on".
   */
  isTurnstileActive(): boolean {
    return Boolean(
      this.config.turnstile_enabled && this.config.turnstile_site_key,
    );
  }

  getPublicConfig() {
    const {
      app_name,
      is_under_maintenance,
      maintenance_message,
      maintenance_blocks_backoffice,
      turnstile_site_key,
    } = this.config;

    return {
      app_name,
      is_under_maintenance,
      maintenance_message,
      // Public: every signed-in staff member needs to know whether they are
      // locked out too, whatever their role.
      maintenance_blocks_backoffice,
      // isTurnstileActive() is the same check the server-side verifiers use,
      // so exposing the widget and enforcing it never disagree.
      turnstile_enabled: this.isTurnstileActive(),
      turnstile_site_key: this.isTurnstileActive() ? turnstile_site_key : null,
      password_policy: this.toWirePasswordPolicy(
        this.getCustomerPasswordRequirements(),
      ),
      backoffice_password_policy: this.toWirePasswordPolicy(
        this.getBackofficePasswordRequirements(),
      ),
    };
  }

  /**
   * Every updateXConfig method below funnels through here after its own
   * write — one place recording who changed what, rather than five copies
   * of the same log call. Fire-and-forget by AdminActivityLogService's own
   * contract (never throws), so a logging hiccup can't undo a setting that
   * already saved.
   */
  private async logSettingsUpdate(
    actor: User,
    changedFields: string[],
    message: ActivityLogMessage,
  ): Promise<void> {
    if (changedFields.length === 0) return;

    await this.adminActivityLogService.log({
      actor_id: actor.id,
      actor_name: actor.full_name,
      actor_email: actor.email,
      action: 'settings_update',
      target_type: 'app_config',
      target_id: 1,
      message,
      metadata: { changed_fields: changedFields },
    });
  }

  async updateConfig(
    dto: UpdateAppConfigDto,
    actor: User,
  ): Promise<AppConfig> {
    await this.configRepository.update(1, dto);
    await this.loadConfig();
    await this.publisher.publish(CONFIG_RELOAD_CHANNEL, '1');
    await this.logSettingsUpdate(
      actor,
      Object.keys(dto),
      'general_settings_updated',
    );
    return this.config;
  }

  async updateSecurityConfig(
    dto: UpdateAppConfigSecurityDto,
    actor: User,
  ): Promise<AppConfig> {
    // Refused rather than saved, because the state it would create locks
    // everyone out.
    //
    // The two halves of Turnstile live in different places: the site key
    // is public and stored here from the settings form, while the secret
    // is TURNSTILE_SECRET_KEY in the server's env. isTurnstileActive()
    // only consults the site key, so with the toggle on and no secret
    // configured the widget renders and the guard enforces, while
    // TurnstileService.verify() fails closed on every call — refusing
    // every login and registration, including the one right after a
    // password reset. Better to refuse the toggle than to hand someone a
    // switch that bricks their own sign-in.
    if (dto.turnstile_enabled === true) {
      const secret = this.configService.get<string>("TURNSTILE_SECRET_KEY");
      if (!secret) {
        throw AppException.badRequest(
          ERROR_CODE.TURNSTILE_SECRET_NOT_CONFIGURED,
        );
      }
    }

    const securityConfig: Partial<AppConfig> = {
      ...(dto.backoffice_m2fa_enabled !== undefined && {
        backoffice_m2fa_enabled: dto.backoffice_m2fa_enabled,
      }),

      // Was accepted by the DTO and sent by the form but never actually
      // applied here — the toggle saved, the setting itself never moved.
      ...(dto.require_email_confirmation !== undefined && {
        require_email_confirmation: dto.require_email_confirmation,
      }),

      ...(dto.backoffice_password_policy !== undefined && {
        backoffice_password_policy: dto.backoffice_password_policy,
      }),

      ...(dto.session_expiration_minutes !== undefined && {
        session_expiration_minutes: dto.session_expiration_minutes,
      }),

      ...(dto.alert_on_new_device !== undefined && {
        alert_on_new_device: dto.alert_on_new_device,
      }),

      ...(dto.turnstile_enabled !== undefined && {
        turnstile_enabled: dto.turnstile_enabled,
      }),

      ...(dto.turnstile_site_key !== undefined && {
        turnstile_site_key: dto.turnstile_site_key,
      }),
    };

    if (Object.keys(securityConfig).length > 0) {
      await this.configRepository.update(1, securityConfig);
    }

    await this.loadConfig();

    await this.publisher.publish(CONFIG_RELOAD_CHANNEL, '1');

    await this.logSettingsUpdate(
      actor,
      Object.keys(securityConfig),
      'security_settings_updated',
    );

    return this.config;
  }

  async updateNotificationsConfig(
    dto: UpdateAppConfigNotificationsDto,
    actor: User,
  ): Promise<AppConfig> {
    const notificationsConfig: Partial<AppConfig> = {
      ...(dto.sms_notifications_enabled !== undefined && {
        sms_notifications_enabled: dto.sms_notifications_enabled,
      }),

      ...(dto.email_notifications_enabled !== undefined && {
        email_notifications_enabled: dto.email_notifications_enabled,
      }),

      ...(dto.push_notifications_enabled !== undefined && {
        push_notifications_enabled: dto.push_notifications_enabled,
      }),
    };

    if (Object.keys(notificationsConfig).length > 0) {
      await this.configRepository.update(1, notificationsConfig);
    }

    await this.loadConfig();

    // EmailWorker/SmsWorker each read this same in-memory config on every
    // job (see their own getConfig() call) — the pub/sub reload is what
    // makes a toggle flipped here take effect on other running instances
    // (and other processes sharing this Redis, e.g. the queue workers if
    // they run separately) without a restart, same as every other
    // updateXConfig method here.
    await this.publisher.publish(CONFIG_RELOAD_CHANNEL, '1');

    await this.logSettingsUpdate(
      actor,
      Object.keys(notificationsConfig),
      'sending_channels_updated',
    );

    return this.config;
  }

  async updateMaintenanceConfig(
    dto: UpdateAppConfigMaintenanceDto,
    actor: User,
  ): Promise<AppConfig> {
    const maintenanceConfig: Partial<AppConfig> = {
      ...(dto.is_under_maintenance !== undefined && {
        is_under_maintenance: dto.is_under_maintenance,
      }),

      ...(dto.maintenance_message !== undefined && {
        maintenance_message: dto.maintenance_message || null,
      }),

      ...(dto.maintenance_blocks_backoffice !== undefined && {
        maintenance_blocks_backoffice: dto.maintenance_blocks_backoffice,
      }),




    };

    if (Object.keys(maintenanceConfig).length > 0) {
      await this.configRepository.update(1, maintenanceConfig);
    }

    await this.loadConfig();

    // The reload is what makes the switch take effect on every running
    // instance sharing this Redis immediately.
    await this.publisher.publish(CONFIG_RELOAD_CHANNEL, '1');

    // A more specific message than the generic one: this switch can take
    // the whole app down, so the log should show on/off at a glance.
    if (dto.is_under_maintenance !== undefined) {
      await this.logSettingsUpdate(
        actor,
        ['is_under_maintenance'],
        dto.is_under_maintenance ? 'maintenance_enabled' : 'maintenance_disabled',
      );
    }
    if (dto.maintenance_blocks_backoffice !== undefined) {
      await this.logSettingsUpdate(
        actor,
        ['maintenance_blocks_backoffice'],
        dto.maintenance_blocks_backoffice
          ? 'maintenance_backoffice_extended'
          : 'maintenance_backoffice_restricted',
      );
    }
    return this.config;
  }

  async setCompLogo(file: Express.Multer.File) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;
      const config = await manager.findOne(AppConfig, { where: { id: 1 } });

      if (!config) {
        throw new NotFoundException('App config not found');
      }

      const existingLogo = await this.fileRefRepository.findOne({
        where: {
          entity_type: ENTITES_TYPES.APP_CONFIG,
          entity_id: config.id.toString(),
        },
      });

      if (existingLogo) {
        await this.filesService.deleteFile(existingLogo.id, queryRunner);
        await manager.delete(FileReference, existingLogo.id);
      }

      const fileOptions = getFileOptions(
        file,
        'admin/company-logo',
        ENTITES_TYPES.APP_CONFIG,
        config.id.toString(),
      );

      const uploadedFile = await this.filesService.createFile(
        fileOptions,
        queryRunner,
      );

      await queryRunner.commitTransaction();

      return await this.filesService.getFileUrlById(uploadedFile.id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error('Failed to set company logo', error.stack);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async deleteCompLogo() {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;
      const config = await manager.findOne(AppConfig, { where: { id: 1 } });

      if (!config) {
        throw new NotFoundException('App config not found');
      }

      const existingLogo = await this.fileRefRepository.findOne({
        where: {
          entity_type: ENTITES_TYPES.APP_CONFIG,
          entity_id: config.id.toString(),
        },
      });

      if (!existingLogo) {
        await queryRunner.commitTransaction();
        return { success: true, message: 'No company logo' };
      }

      await this.filesService.deleteFile(existingLogo.id, queryRunner);
      await manager.delete(FileReference, existingLogo.id);

      await queryRunner.commitTransaction();

      return { success: true };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error('Failed to delete company logo', error.stack);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async getCompLogo() {
    const config = await this.configRepository.findOne({ where: { id: 1 } });

    if (!config) {
      throw new NotFoundException('App config not found');
    }

    const logoRef = await this.fileRefRepository.findOne({
      where: {
        entity_type: ENTITES_TYPES.APP_CONFIG,
        entity_id: config.id.toString(),
      },
    });

    if (!logoRef) {
      return { url: null, data: null };
    }

    return await this.filesService.getFileUrlById(logoRef.id);
  }
}
