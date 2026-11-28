import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLog } from './entities/activity-log.entity';
import { LogActivityInput } from './types/activity-log.types';

@Injectable()
export class ActivityLogService {
  constructor(
    @InjectRepository(ActivityLog)
    private readonly activityLogRepository: Repository<ActivityLog>,
  ) {}

  async logActivity(data: LogActivityInput) {
    const activityLog = this.activityLogRepository.create({
      entity_type: data.entity_type,
      entity_id: data.entity_id.toString(),
      action: data.action,
      actor_id: data.actor_id,
      message: data.message,
      metadata: data.metadata,
    });
    return await this.activityLogRepository.save(activityLog);
  }

  async logsActivites(datas: LogActivityInput[]) {
    const activityLogs = datas.map((data) =>
      this.activityLogRepository.create({
        entity_type: data.entity_type,
        entity_id: data.entity_id.toString(),
        action: data.action,
        actor_id: data.actor_id,
        message: data.message,
        metadata: data.metadata,
      }),
    );
    return await this.activityLogRepository.save(activityLogs);
  }
}
