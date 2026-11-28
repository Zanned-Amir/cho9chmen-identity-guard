import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { PushDevice } from './entities/push-device.entity';
import {
  RegisterPushDeviceDto,
  UnregisterPushDeviceDto,
} from './dto/register-push-device.dto';
import { DEFAULT_PUSH_PROVIDER } from './types/push.types';

/**
 * The push address book: which live devices belong to which staff member.
 *
 * Kept separate from PushService (which only talks to gateways) so that
 * resolving recipients and delivering to them stay independent — the
 * notification domain asks this for tokens, the worker tells it which ones
 * came back dead, and neither needs to know how Expo works.
 */
@Injectable()
export class PushDeviceService {
  private readonly logger = new Logger(PushDeviceService.name);

  constructor(
    @InjectRepository(PushDevice)
    private readonly pushDeviceRepository: Repository<PushDevice>,
  ) {}

  /**
   * Register, or re-register, this install.
   *
   * Matched on the install id first and the token second, because the two
   * change independently: Expo can issue a new token to the same install,
   * and the same handset can be passed to another member of staff and
   * report the token it already had. Either way this has to end up as one
   * row, pointed at whoever is signed in now — a second row would notify
   * the previous owner, and that is the one outcome worth designing
   * against.
   */
  async registerPushDevice(
    dto: RegisterPushDeviceDto,
    user_id: number,
  ): Promise<PushDevice> {
    const existing = dto.device_id
      ? ((await this.pushDeviceRepository.findOne({
          where: { device_id: dto.device_id },
        })) ??
        (await this.pushDeviceRepository.findOne({
          where: { token: dto.token },
        })))
      : await this.pushDeviceRepository.findOne({
          where: { token: dto.token },
        });

    const device = existing ?? this.pushDeviceRepository.create();

    device.token = dto.token;
    device.user_id = user_id;
    device.device_id = dto.device_id ?? null;
    device.platform = dto.platform;
    device.provider = DEFAULT_PUSH_PROVIDER;
    device.device_name = dto.device_name ?? null;
    device.app_version = dto.app_version ?? null;
    device.is_active = true;
    device.last_seen_at = new Date();

    const saved = await this.pushDeviceRepository.save(device);

    this.logger.debug(
      `Push device ${existing ? 'refreshed' : 'registered'} for user ${user_id} (${dto.platform})`,
    );

    return saved;
  }

  /**
   * Called on sign-out. Deactivates rather than deletes, and scoped to the
   * signing-out user so one staff member cannot silence another's device
   * by posting their token.
   */
  async unregisterPushDevice(
    dto: UnregisterPushDeviceDto,
    user_id: number,
  ): Promise<void> {
    await this.pushDeviceRepository.update(
      { token: dto.token, user_id },
      { is_active: false },
    );

    this.logger.debug(`Push device unregistered for user ${user_id}`);
  }

  /** Live tokens for a set of recipients — the only thing the
   * notification domain needs from this table. */
  async getActiveTokensForUsers(user_ids: number[]): Promise<string[]> {
    if (user_ids.length === 0) return [];

    const devices = await this.pushDeviceRepository.find({
      where: { user_id: In(user_ids), is_active: true },
      select: { token: true },
    });

    return devices.map((device) => device.token);
  }

  async getPushDevicesForUser(user_id: number): Promise<PushDevice[]> {
    return await this.pushDeviceRepository.find({
      where: { user_id, is_active: true },
      order: { last_seen_at: 'DESC' },
    });
  }

  /**
   * Retire every device of one user.
   *
   * For signing out everywhere, and for an account that has been
   * suspended or deleted: those devices cannot ask to be unregistered
   * themselves, so the server does it for them.
   */
  async deactivateAllPushDevicesForUser(user_id: number): Promise<void> {
    const result = await this.pushDeviceRepository.update(
      { user_id, is_active: true },
      { is_active: false },
    );

    if (result.affected) {
      this.logger.debug(
        `Deactivated ${result.affected} push device(s) for user ${user_id}`,
      );
    }
  }

  /**
   * Retire one physical device of one user.
   *
   * The caller passes the install id — the same value the client sends as
   * `x-device-fingerprint` on every request and as `device_id` when it
   * registers — which is what lets a revoked session find the handset it
   * was signed in on without this table knowing what a session is.
   *
   * Scoped to the user as well, so an id observed from elsewhere cannot
   * silence somebody else's phone.
   */
  async deactivatePushDevicesForDevice(
    user_id: number,
    device_id: string | null,
  ): Promise<void> {
    if (!device_id) return;

    const result = await this.pushDeviceRepository.update(
      { user_id, device_id, is_active: true },
      { is_active: false },
    );

    if (result.affected) {
      this.logger.debug(
        `Deactivated push device ${device_id} for user ${user_id}`,
      );
    }
  }

  /** Retiring tokens the gateway reported as permanently gone. Without
   * this every uninstalled app keeps costing a send (and a failed ticket)
   * on every notification, forever. */
  async deactivatePushDevices(tokens: string[]): Promise<void> {
    if (tokens.length === 0) return;

    await this.pushDeviceRepository.update(
      { token: In(tokens) },
      { is_active: false },
    );

    this.logger.warn(
      `Deactivated ${tokens.length} push device(s) reported as unregistered by the gateway`,
    );
  }
}
