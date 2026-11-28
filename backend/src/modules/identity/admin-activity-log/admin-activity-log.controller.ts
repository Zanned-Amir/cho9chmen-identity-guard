import { Controller, Get } from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from '../auth/types/auth.types';
import { AdminActivityLogService } from './admin-activity-log.service';

@Controller('admin-activity-log')
export class AdminActivityLogController {
  constructor(
    private readonly adminActivityLogService: AdminActivityLogService,
  ) {}

  @Permissions([
    { resource: RESSOURCE.admin_activity_log, actions: [ACTION.read] },
  ])
  @Get()
  async findAll(@Paginate() query: PaginateQuery) {
    return await this.adminActivityLogService.findAll(query);
  }
}
