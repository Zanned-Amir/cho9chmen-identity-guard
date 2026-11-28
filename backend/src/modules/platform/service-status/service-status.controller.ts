import { Controller, Get } from '@nestjs/common';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import { ServiceStatusService } from './service-status.service';

/**
 * What every external dependency is doing right now.
 *
 * Exists because "it's broken" was never answerable from inside the
 * backoffice: a missing token, a switched-off integration and a third
 * party being down all presented as the same silence, and telling them
 * apart meant reading server logs.
 *
 * Gated on system_log rather than on each service's own resource: this
 * is one page about the machine, and whoever is allowed to read the logs
 * is exactly who is meant to be diagnosing it.
 */
@Controller('developer/service-status')
export class ServiceStatusController {
  constructor(private readonly serviceStatus: ServiceStatusService) {}

  @Permissions([{ resource: RESSOURCE.system_log, actions: [ACTION.read] }])
  @Get()
  async getServiceStatus() {
    return await this.serviceStatus.getServiceStatus();
  }
}
