import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import TelegramBot from 'node-telegram-bot-api';
import type { Message } from 'node-telegram-bot-api';
import { TelegramLink } from './entities/telegram-link.entity';
import { Repository } from 'typeorm';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { REDIS_CLIENT } from 'src/modules/integrations/redis/constant/redis.constant';
import { Redis } from 'ioredis';
import { plainToInstance } from 'class-transformer';
import { UserAuthTelegramDto } from './dto/telegram.dto';
import { validate } from 'class-validator';
import { AuthService } from 'src/modules/identity/auth/auth.service';
import { EXPIRED_OTP_EMAIL } from 'src/modules/identity/auth/constant/auth.constant';
import { I18nService } from 'nestjs-i18n';
import { paginate, type PaginateQuery } from 'nestjs-paginate';
import { telegramLinksPaginationConfig } from './pagination/telegram.pagination';

@Injectable()
export class TelegramService {
  private bot: TelegramBot;
  private readonly logger = new Logger(TelegramService.name);

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(TelegramLink)
    private readonly telegramLinkRepository: Repository<TelegramLink>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @Inject(REDIS_CLIENT) private readonly redisClient: Redis,
    private readonly authService: AuthService,
    private readonly i18n: I18nService,
  ) {
    const isEnabled =
      this.configService.getOrThrow<boolean>('TELEGRAM_ENABLED');
    if (!isEnabled) {
      this.logger.warn('Telegram bot is disabled. No messages will be sent.');
      return;
    }
    const token = this.configService.getOrThrow<string>('TELEGRAM_BOT_TOKEN');

    const pollingEnabled =
      this.configService.getOrThrow<boolean>('TELEGRAM_LONG_POLLING') ?? false;

    this.bot = pollingEnabled
      ? new TelegramBot(token, { polling: true })
      : new TelegramBot(token, { polling: false });
  }

  private translate(
    key: string,
    lang: 'en' | 'fr' | 'ar' | 'tn' = 'fr',
    args?: Record<string, unknown>,
  ): string {
    return String(this.i18n.translate(key, { lang, args }));
  }

  async sendMessage(chat_id: string | number, text: string): Promise<boolean> {
    if (!this.bot) {
      this.logger.warn('Telegram bot is not enabled. Message not sent.');
      return false;
    }

    try {
      await this.bot.sendMessage(chat_id, text);

      this.logger.log(`Message sent to chat_id: ${chat_id}`);
      return true;
    } catch (err) {
      // Handle specific Telegram errors based on node-telegram-bot-api error structure
      if (err.response && err.response.body) {
        const errorBody = err.response.body;

        // Check for 403 - bot blocked by user
        if (
          errorBody.error_code === 403 &&
          errorBody.description?.includes('bot was blocked by the user')
        ) {
          this.logger.warn(
            `Bot was blocked by user ${chat_id}. Removing from whitelist.`,
          );
          await this.revokeTelegramAccessSilently(Number(chat_id));

          return false;
        }

        // Check for 400 - chat not found (user deleted account)
        if (
          errorBody.error_code === 400 &&
          errorBody.description?.includes('chat not found')
        ) {
          this.logger.warn(
            `Chat ${chat_id} not found. Removing from whitelist.`,
          );
          await this.revokeTelegramAccessSilently(Number(chat_id));

          return false;
        }

        // Log other API errors
        this.logger.error(
          `Telegram API error ${errorBody.error_code} for chat_id ${chat_id}: ${errorBody.description}`,
        );
      } else {
        // Network or other errors
        this.logger.error(
          `Failed to send message to ${chat_id}: ${err.message}`,
          err.stack,
        );
      }
      return false;
    }
  }

  async processMessage(msg: Message): Promise<void> {
    const chat_id = msg.chat.id;
    const text = msg.text?.trim().toLowerCase();

    if (!text) {
      return;
    }

    if (text === '/start') {
      await this.sendMessage(
        chat_id,
        this.translate('telegram.messages.start_authenticated'),
      );
      return;
    }

    if (text === '/help') {
      await this.sendMessage(chat_id, this.translate('telegram.messages.help'));
      return;
    }

    if (text === '/revoke') {
      await this.revokeTelegramAccess(chat_id);
      return;
    }

    await this.sendMessage(
      chat_id,
      this.translate('telegram.messages.unknown_command'),
    );
  }

  async isChatWhitelisted(chat_id: string | number): Promise<boolean> {
    try {
      const isMember = await this.redisClient.sismember(
        'telegram:whitelist',
        chat_id.toString(),
      );
      return !!isMember;
    } catch (error) {
      this.logger.error(
        `Error checking whitelist for ${chat_id}: ${error.message}`,
      );
      return false;
    }
  }

  private async validateEmail(email: string) {
    const loginDto = plainToInstance(UserAuthTelegramDto, { email });
    const errors = await validate(loginDto);

    if (errors.length > 0) {
      return false;
    }
    return true;
  }

  private async sendOtp(user_id: number, chat_id: string) {
    return await this.authService.sendOtpTelegram(user_id, chat_id);
  }

  private async verifyOtp(user_id: number, token: string, otp: string) {
    return await this.authService.verifyOtpTelegram(user_id, otp, token);
  }

  private async checkTelegramStatus(chat_id: string | number) {
    try {
      const link = await this.telegramLinkRepository.findOne({
        where: { chat_id: chat_id.toString() },
      });
      if (link) {
        if (link.is_active) {
          return 'valid';
        }
        return 'chat expired';
      }

      return 'invalid';
    } catch (error) {
      this.logger.error(
        `Error checking telegram status for ${chat_id}: ${error.message}`,
      );
      return 'invalid';
    }
  }

  async processAuthMessage(chat_id: number): Promise<User | null> {
    const cacheKey = `telegram:link:${chat_id}`;

    try {
      let user_id: number | null = null;
      const cachedData = await this.redisClient.get(cacheKey);

      if (cachedData) {
        const cachedLink = JSON.parse(cachedData) as {
          user_id: number;
          is_active: boolean;
        };

        if (!cachedLink.is_active) {
          await this.redisClient.srem('telegram:whitelist', chat_id.toString());
          await this.sendMessage(
            chat_id,
            this.translate('telegram.auth.link_not_found'),
          );
          return null;
        }

        user_id = cachedLink.user_id;
      } else {
        const telegramLink = await this.telegramLinkRepository.findOne({
          where: { chat_id: chat_id.toString(), is_active: true },
        });

        if (!telegramLink) {
          this.logger.warn(
            `No active Telegram link found for chat_id: ${chat_id}`,
          );
          await this.redisClient.srem('telegram:whitelist', chat_id.toString());
          await this.sendMessage(
            chat_id,
            this.translate('telegram.auth.link_not_found'),
          );
          return null;
        }

        user_id = telegramLink.user_id;

        await this.redisClient.setex(
          cacheKey,
          3600,
          JSON.stringify({
            user_id: telegramLink.user_id,
            is_active: telegramLink.is_active,
          }),
        );
      }

      const user = await this.userRepository.findOne({
        where: { id: user_id },
        relations: ['roles'],
      });

      if (!user) {
        this.logger.warn(`No user found for Telegram chat_id: ${chat_id}`);
        await this.redisClient.srem('telegram:whitelist', chat_id.toString());
        await this.redisClient.del(cacheKey);
        await this.sendMessage(
          chat_id,
          this.translate('telegram.auth.link_not_found'),
        );
        return null;
      }

      //Add authorization checks based on msg content or user roles/permissions if needed
      //==================================

      //==================================

      return user;
    } catch (error) {
      this.logger.error(
        `Authorization check failed for chat_id ${chat_id}: ${error.message}`,
        error.stack,
      );
      await this.sendMessage(
        chat_id,
        this.translate('telegram.auth.permission_denied'),
      );
      return null;
    }
  }

  private async handleAuthFlow(chat_id: number, text: string): Promise<void> {
    try {
      const linkStatus = await this.checkTelegramStatus(chat_id);
      if (linkStatus === 'valid') {
        await this.redisClient.sadd('telegram:whitelist', chat_id.toString());
        await this.processMessage({
          ...({ chat: { id: chat_id }, text } as unknown as Message),
        });
        return;
      }

      if (linkStatus === 'chat expired') {
        await this.sendMessage(
          chat_id,
          this.translate('telegram.auth.chat_expired'),
        );
        return;
      }

      const redisKey = `telegram:auth:${chat_id}`;
      const step = await this.redisClient.get(`${redisKey}:step`);

      if (!step) {
        await this.sendMessage(
          chat_id,
          this.translate('telegram.auth.request_email'),
        );
        await this.redisClient.setex(
          `${redisKey}:step`,
          Math.ceil(EXPIRED_OTP_EMAIL / 1000),
          'email',
        );
        return;
      }

      if (step === 'email') {
        const isValidEmail = await this.validateEmail(text);
        if (!isValidEmail) {
          await this.sendMessage(
            chat_id,
            this.translate('telegram.auth.invalid_email'),
          );
          return;
        }

        const user = await this.userRepository.findOne({
          where: { email: text.toLowerCase() },
        });

        if (!user) {
          await this.sendMessage(
            chat_id,
            this.translate('telegram.auth.user_not_found'),
          );
          return;
        }

        await this.redisClient.setex(
          `${redisKey}:email`,
          Math.ceil(EXPIRED_OTP_EMAIL / 1000),
          text.toLowerCase(),
        );
        await this.redisClient.setex(
          `${redisKey}:userId`,
          Math.ceil(EXPIRED_OTP_EMAIL / 1000),
          String(user.id),
        );

        const res = await this.sendOtp(user.id, chat_id.toString());
        if (res?.token) {
          await this.redisClient.setex(
            `${redisKey}:otp_token`,
            Math.ceil(EXPIRED_OTP_EMAIL / 1000),
            res.token,
          );
        }

        await this.sendMessage(
          chat_id,
          this.translate('telegram.auth.otp_sent'),
        );
        await this.redisClient.setex(
          `${redisKey}:step`,
          Math.ceil(EXPIRED_OTP_EMAIL / 1000),
          'otp',
        );
        return;
      }

      if (step === 'otp') {
        const token = await this.redisClient.get(`${redisKey}:otp_token`);
        const userId = await this.redisClient.get(`${redisKey}:userId`);

        if (!token || !userId) {
          await this.sendMessage(
            chat_id,
            this.translate('telegram.auth.invalid_otp'),
          );
          return;
        }

        const verified = await this.verifyOtp(Number(userId), token, text);
        if (!verified) {
          await this.sendMessage(
            chat_id,
            this.translate('telegram.auth.invalid_otp'),
          );
          return;
        }

        await this.redisClient.sadd('telegram:whitelist', chat_id.toString());

        let telegramLink = await this.telegramLinkRepository.findOne({
          where: { chat_id: chat_id.toString() },
        });

        if (!telegramLink) {
          telegramLink = this.telegramLinkRepository.create({
            user_id: Number(userId),
            chat_id: chat_id.toString(),
            is_active: true,
            authorized_at: new Date(),
          });
        } else {
          telegramLink.user_id = Number(userId);
          telegramLink.is_active = true;
          telegramLink.authorized_at = new Date();
        }

        await this.telegramLinkRepository.save(telegramLink);

        await this.redisClient.del(`${redisKey}:step`);
        await this.redisClient.del(`${redisKey}:email`);
        await this.redisClient.del(`${redisKey}:userId`);
        await this.redisClient.del(`${redisKey}:otp_token`);
        await this.redisClient.del(`telegram:link:${chat_id}`);

        await this.sendMessage(
          chat_id,
          this.translate('telegram.auth.link_success'),
        );
      }
    } catch (error) {
      this.logger.error(
        `Error in auth flow for chat_id ${chat_id}: ${error.message}`,
        error.stack,
      );
    }
  }

  async revokeTelegramAccess(chat_id: string | number): Promise<void> {
    try {
      await this.redisClient.srem('telegram:whitelist', chat_id.toString());

      const link = await this.telegramLinkRepository.findOne({
        where: { chat_id: chat_id.toString() },
      });

      if (link) {
        link.is_active = false;
        await this.telegramLinkRepository.save(link);
      }

      await this.redisClient.del(`telegram:link:${chat_id}`);
      await this.sendMessage(
        chat_id,
        this.translate('telegram.messages.revoked'),
      );
    } catch (error) {
      this.logger.error(
        `Error revoking telegram access for ${chat_id}: ${error.message}`,
      );
    }
  }

  private async revokeTelegramAccessSilently(
    chat_id: string | number,
  ): Promise<void> {
    try {
      await this.redisClient.srem('telegram:whitelist', chat_id.toString());

      const link = await this.telegramLinkRepository.findOne({
        where: { chat_id: chat_id.toString() },
      });

      if (link) {
        link.is_active = false;
        link.expires_at = new Date();
        await this.telegramLinkRepository.save(link);
      }

      await this.redisClient.del(`telegram:link:${chat_id}`);
      this.logger.log(`Silently revoked access for blocked user ${chat_id}`);
    } catch (error) {
      this.logger.error(
        `Error silently revoking telegram access for ${chat_id}: ${error.message}`,
      );
    }
  }

  async getTelegramTokens(query: PaginateQuery) {
    return await paginate(
      query,
      this.telegramLinkRepository,
      telegramLinksPaginationConfig,
    );
  }

  async getTelegramTokenById(id: number) {
    const token = await this.telegramLinkRepository.findOne({
      where: { id },
      relations: ['user'],
    });

    if (!token) {
      throw new NotFoundException(`Telegram token with ID ${id} not found`);
    }

    return token;
  }
}
