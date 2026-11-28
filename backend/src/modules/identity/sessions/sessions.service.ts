import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type PaginateQuery, paginate } from 'nestjs-paginate';
import { Not, type Repository } from 'typeorm';
import { AdminActivityLogService } from '../admin-activity-log/admin-activity-log.service';
import type { User } from '../users/entities/user.entity';
import { getMaxRoleLevel } from '../users/types/users.types';
import { Session } from './entities/session.entity';
import { sessionPaginationConfig } from './pagination/session.pagination';
import { SESSION_REVOC_R } from './types/session.types';
import { PushDeviceService } from 'src/modules/integrations/push/push-device.service';

type SessionOptions = {
  include_current_session?: boolean;
  current_session_id?: number | null;
};

@Injectable()
export class SessionsService {
  constructor(
    @InjectRepository(Session)
    private readonly sessionRepository: Repository<Session>,
    private readonly adminActivityLogService: AdminActivityLogService,
    private readonly pushDeviceService: PushDeviceService,
  ) {}

  /**
   * Stop notifying the handsets the given sessions were signed in on.
   *
   * Sessions and push devices are matched on the install id: the session
   * stores it as `device_fingerprint`, the app registers its push token
   * under the same value as `device_id`. That is deliberately all the
   * coupling there is — the push table knows nothing about sessions, and
   * revoking one here does not need it to.
   *
   * Without this, revoking a session from the backoffice left the phone
   * receiving alerts for someone who was no longer signed in, because the
   * only thing that ever retired a token was the client asking politely.
   */
  private async retirePushDevicesForSessions(
    sessions: Pick<Session, 'user_id' | 'device_fingerprint'>[],
  ): Promise<void> {
    for (const session of sessions) {
      await this.pushDeviceService.deactivatePushDevicesForDevice(
        session.user_id,
        session.device_fingerprint,
      );
    }
  }

  // ─── Guard ────────────────────────────────────────────────────────────────

  private shouldExcludeCurrent(
    include_current_session = true, // ← default: include current
    current_session_id: number | null = null, // ← default: no session
  ): current_session_id is number {
    return include_current_session === false && Number(current_session_id) > 0;
  }

  // ─── Admin Queries ────────────────────────────────────────────────────────

  async getSessions(query: PaginateQuery) {
    return await paginate<Session>(
      query,
      this.sessionRepository,
      sessionPaginationConfig,
    );
  }

  async getSessionById(id: number) {
    const session = await this.sessionRepository.findOne({
      where: { id },
      relations: ['user', 'user.roles'],
    });
    if (!session) {
      throw new NotFoundException(`Session with id ${id} not found`);
    }
    return session;
  }

  async getSessionsByUserId(user_id: number, query: PaginateQuery) {
    const queryBuilder = this.sessionRepository
      .createQueryBuilder('session')
      .where('session.user_id = :user_id', { user_id });

    return await paginate<Session>(
      query,
      queryBuilder,
      sessionPaginationConfig,
    );
  }

  // ─── My Sessions (User) ───────────────────────────────────────────────────

  async getMySessions(user_id: number, query: PaginateQuery) {
    const queryBuilder = this.sessionRepository
      .createQueryBuilder('session')
      .where('session.user_id = :user_id', { user_id })
      .andWhere('session.is_active = :is_active', { is_active: true });

    return await paginate<Session>(query, queryBuilder, {
      ...sessionPaginationConfig,
      relations: [],
    });
  }

  async getMySession(user_id: number, session_id: number) {
    const session = await this.sessionRepository.findOne({
      where: { id: session_id, user_id, is_active: true },
    });
    if (!session) {
      throw new NotFoundException(
        `Session with id ${session_id} not found or not active`,
      );
    }
    return session;
  }

  async getCurrentSession(user_id: number, session_id: number | null) {
    if (!session_id || session_id <= 0) {
      throw new NotFoundException('Current session not found');
    }

    const session = await this.sessionRepository.findOne({
      where: { id: session_id, user_id },
      relations: ['user', 'user.roles'],
    });

    if (!session) {
      throw new NotFoundException('Current session not found');
    }

    return session;
  }

  async revokeMySession(user_id: number, session_id: number) {
    const session = await this.sessionRepository.findOne({
      where: { id: session_id, user_id, is_active: true },
    });
    if (!session) {
      throw new NotFoundException(
        `Session with id ${session_id} not found or not active`,
      );
    }
    session.is_active = false;
    session.revoked_at = new Date();
    await this.sessionRepository.save(session);
    await this.retirePushDevicesForSessions([session]);
    return session;
  }

  async revokeALLMySessions(user_id: number, current_session_id: number) {
    // Read before the update: afterwards nothing tells these apart from
    // sessions that were already inactive, and their fingerprints are
    // what identify the handsets to silence.
    const revoked = await this.sessionRepository.find({
      where: { user_id, id: Not(current_session_id) },
      select: { user_id: true, device_fingerprint: true },
    });

    await this.sessionRepository.update(
      { user_id, id: Not(current_session_id) },
      {
        is_active: false,
        revoked_at: new Date(),
        revoke_reason: SESSION_REVOC_R.user_request,
      },
    );

    await this.retirePushDevicesForSessions(revoked);
    return true;
  }

  // ─── Admin Delete ─────────────────────────────────────────────────────────

  async deleteSessionById(id: number, actor?: User) {
    const result = await this.sessionRepository.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Session with id ${id} not found`);
    }

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'resource_delete',
        target_type: 'session',
        target_id: id,
      });
    }
  }

  async deleteSessionsByUserId(
    user_id: number,
    options: SessionOptions = {},
    actor?: User,
  ) {
    const currentId = options.current_session_id ?? null;
    const includeCurrent = options.include_current_session ?? true;

    const where = this.shouldExcludeCurrent(includeCurrent, currentId)
      ? { user_id, id: Not(currentId) }
      : { user_id };

    const result = await this.sessionRepository.delete(where);
    if (!result.affected) {
      throw new NotFoundException(`No sessions found for user id ${user_id}`);
    }

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'resource_delete',
        target_type: 'user',
        target_id: user_id,
        target_label: `${result.affected} session(s) for user ${user_id}`,
      });
    }
  }

  async deleteAllSessions(options: SessionOptions = {}, actor?: User) {
    const currentId = options.current_session_id ?? null;
    const includeCurrent = options.include_current_session ?? true;

    if (this.shouldExcludeCurrent(includeCurrent, currentId)) {
      // currentId is narrowed to `number` here — safe to use directly
      await this.sessionRepository.delete({ id: Not(currentId) });
    } else {
      await this.sessionRepository
        .createQueryBuilder()
        .delete()
        .from(Session)
        .execute();
    }

    // System-wide — every session row, every user, gone. Worth its own
    // clearly-worded entry rather than folding into the generic
    // resource_delete used for a single/per-user delete above.
    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'resource_delete',
        target_type: 'session',
        message: 'all_sessions_deleted',
      });
    }

    return true;
  }

  // ─── Admin Revoke ─────────────────────────────────────────────────────────

  async revokeSession(id: number, reason: string, actor?: User) {
    const session = await this.getSessionById(id);
    if (!session.is_active) {
      throw new NotFoundException(`Session with id ${id} is already revoked`);
    }

    // Revoking someone else's own current device isn't self-service — an
    // admin must outrank the session's owner, same rule as UserLevelGuard
    // for direct user actions. Revoking one of your *own* other sessions
    // (a different device) is exempt — you always outrank yourself.
    if (
      actor &&
      actor.id !== session.user_id &&
      getMaxRoleLevel(actor.roles) <= getMaxRoleLevel(session.user?.roles)
    ) {
      throw new ForbiddenException(
        'You cannot revoke sessions belonging to a user with an equal or higher role level.',
      );
    }

    session.is_active = false;
    session.revoked_at = new Date();
    session.revoke_reason = reason;
    await this.sessionRepository.save(session);
    await this.retirePushDevicesForSessions([session]);

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'session_revoked',
        target_type: 'session',
        target_id: session.id,
        target_label: `#${session.id}`,
        message: 'session_revoked',
        metadata: { params: { reason, user_id: session.user_id } },
      });
    }

    return session;
  }

  async revokeSessionsByUserId(
    user_id: number,
    reason: string,
    options: SessionOptions = {},
    actor?: User,
  ) {
    if (actor && actor.id !== user_id) {
      const targetSession = await this.sessionRepository.findOne({
        where: { user_id },
        relations: ['user', 'user.roles'],
      });
      if (
        targetSession?.user &&
        getMaxRoleLevel(actor.roles) <= getMaxRoleLevel(targetSession.user.roles)
      ) {
        throw new ForbiddenException(
          'You cannot revoke sessions belonging to a user with an equal or higher role level.',
        );
      }
    }

    const currentId = options.current_session_id ?? null;
    const includeCurrent = options.include_current_session ?? true;

    const where = this.shouldExcludeCurrent(includeCurrent, currentId)
      ? { user_id, id: Not(currentId) }
      : { user_id };

    const sessions = await this.sessionRepository.find({ where });
    if (sessions.length === 0) {
      throw new NotFoundException(`No sessions found for user id ${user_id}`);
    }

    await this.sessionRepository.update(where, {
      is_active: false,
      revoked_at: new Date(),
      revoke_reason: reason,
    });

    await this.retirePushDevicesForSessions(sessions);

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'sessions_revoked_bulk',
        target_type: 'user',
        target_id: user_id,
        target_label: null,
        message: 'user_sessions_revoked',
        metadata: { params: { count: sessions.length, reason } },
      });
    }

    return sessions;
  }

  async revokeAllSessions(options: SessionOptions = {}, actor?: User) {
    const currentId = options.current_session_id ?? null;
    const includeCurrent = options.include_current_session ?? true;

    const where = this.shouldExcludeCurrent(includeCurrent, currentId)
      ? { is_active: true, id: Not(currentId) }
      : { is_active: true };

    await this.sessionRepository.update(where, {
      is_active: false,
      revoked_at: new Date(),
      revoke_reason: SESSION_REVOC_R.system_cleanup,
    });

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'sessions_revoked_bulk',
        target_type: 'session',
        message: 'all_sessions_revoked',
      });
    }

    return true;
  }

  // ─── Admin Unrevoke ───────────────────────────────────────────────────────

  async unrevokeSession(id: number, actor?: User) {
    const session = await this.getSessionById(id);
    if (session.is_active === true) {
      throw new NotFoundException(`Session with id ${id} is not revoked`);
    }
    session.is_active = true;
    session.revoked_at = null;
    session.revoke_reason = null;
    await this.sessionRepository.save(session);

    if (actor) {
      await this.adminActivityLogService.log({
        actor_id: actor.id,
        actor_name: actor.full_name,
        actor_email: actor.email,
        action: 'resource_update',
        target_type: 'session',
        target_id: session.id,
        target_label: `#${session.id}`,
        message: 'session_reactivated',
        metadata: { params: { user_id: session.user_id } },
      });
    }

    return session;
  }
}
