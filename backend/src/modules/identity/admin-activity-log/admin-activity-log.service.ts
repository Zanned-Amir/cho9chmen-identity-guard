import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type PaginateQuery, paginate } from 'nestjs-paginate';
import type { Repository } from 'typeorm';
import { AdminActivityLog } from './entities/admin-activity-log.entity';
import { adminActivityLogPaginateConfig } from './pagination/admin-activity-log.pagination';
import type { LogAdminActivityInput } from './types/admin-activity-log.types';

@Injectable()
export class AdminActivityLogService {
  constructor(
    @InjectRepository(AdminActivityLog)
    private readonly adminActivityLogRepository: Repository<AdminActivityLog>,
  ) {}

  /**
   * Fire-and-forget by convention: callers should not let a logging
   * failure break the action being logged. Never throws — logs and
   * swallows instead, since a missed audit entry is far less costly than
   * a failed invite/role-change/session-revoke that already committed.
   */
  async log(input: LogAdminActivityInput): Promise<void> {
    try {
      const entry = this.adminActivityLogRepository.create({
        actor_id: input.actor_id ?? null,
        actor_name: input.actor_name ?? null,
        actor_email: input.actor_email ?? null,
        action: input.action,
        status: input.status ?? 'success',
        target_type: input.target_type ?? null,
        target_id:
          input.target_id !== undefined && input.target_id !== null
            ? String(input.target_id)
            : null,
        target_label: input.target_label ?? null,
        message: input.message ?? null,
        ip_address: input.ip_address ?? null,
        metadata: input.metadata ?? null,
      });

      await this.adminActivityLogRepository.save(entry);
    } catch {
      // Swallow — see doc comment above.
    }
  }

  async findAll(query: PaginateQuery) {
    return await paginate<AdminActivityLog>(
      query,
      this.adminActivityLogRepository,
      adminActivityLogPaginateConfig,
    );
  }
}
