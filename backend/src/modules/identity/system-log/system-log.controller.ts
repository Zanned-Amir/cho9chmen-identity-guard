import { Controller, Get, Query } from '@nestjs/common';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from '../auth/types/auth.types';
import { FindSystemLogsDto } from './dto/find-system-logs.dto';
import { SystemLogService } from './system-log.service';

@Controller('system-log')
export class SystemLogController {
  constructor(private readonly systemLogService: SystemLogService) {}

  @Permissions([{ resource: RESSOURCE.system_log, actions: [ACTION.read] }])
  @Get()
  async findAll(@Query() dto: FindSystemLogsDto) {
    return await this.systemLogService.findAll({
      page: dto.page,
      limit: dto.limit,
      search: dto.search,
      level: dto.level,
      service: dto.service,
      since: dto.since ? new Date(dto.since) : undefined,
    });
  }

  @Permissions([{ resource: RESSOURCE.system_log, actions: [ACTION.read] }])
  @Get('stats')
  async getStats() {
    return await this.systemLogService.getStats24h();
  }
}
