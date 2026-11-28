import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { AppConfigService } from './app-config.service';
import { UpdateAppConfigDto } from './dto/update-app-config.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { MAX_FILE_SIZE } from 'src/modules/platform/files/constant/files.constant';
import { filterImage } from 'src/common/utils/file.utils';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import { Public } from 'src/common/decorator/public.decorator';
import { UpdateAppConfigSecurityDto } from './dto/update-app-config-security.dto';
import { UpdateAppConfigNotificationsDto } from './dto/update-app-config-notifications.dto';
import { UpdateAppConfigMaintenanceDto } from './dto/update-app-config-maintenance.dto';
import { BypassMaintenance } from 'src/common/decorator/bypass-maintenance.decorator';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import { AuditLog } from 'src/common/decorator/audit-log.decorator';

@Controller('config')
export class AppConfigController {
  constructor(private readonly appConfigService: AppConfigService) {}

  @Permissions([{ resource: RESSOURCE.config, actions: [ACTION.manage] }])
  @Get()
  async getConfig() {
    return this.appConfigService.getConfig();
  }
  @Public()
  @Get('p')
  async getPublicConfig() {
    return this.appConfigService.getPublicConfig();
  }

  @Permissions([{ resource: RESSOURCE.config, actions: [ACTION.manage] }])
  @Patch()
  async updateConfig(
    @Body() dto: UpdateAppConfigDto,
    @CurrentUser() user: User,
  ) {
    return await this.appConfigService.updateConfig(dto, user);
  }

  @Permissions([{ resource: RESSOURCE.config, actions: [ACTION.manage] }])
  @Get('logo')
  async getLogo() {
    return await this.appConfigService.getCompLogo();
  }

  @Permissions([{ resource: RESSOURCE.config, actions: [ACTION.manage] }])
  @UseInterceptors(
    FileInterceptor('file', {
      fileFilter: filterImage,
      limits: { fileSize: MAX_FILE_SIZE },
    }),
  )
  @Permissions([{ resource: RESSOURCE.config, actions: [ACTION.manage] }])
  @AuditLog({ action: 'settings_update', target: 'app_config', message: 'app_logo_changed', idParam: false })
  @Patch('logo/upload')
  async uploadLogo(@UploadedFile() file: Express.Multer.File) {
    return await this.appConfigService.setCompLogo(file);
  }

  @Permissions([{ resource: RESSOURCE.config, actions: [ACTION.manage] }])
  @AuditLog({ action: 'settings_update', target: 'app_config', message: 'app_logo_removed', idParam: false })
  @Delete('logo')
  async deleteLogo() {
    return await this.appConfigService.deleteCompLogo();
  }

  @Permissions([
    { resource: RESSOURCE.security_config, actions: [ACTION.manage] },
  ])
  @Patch('security')
  async updateSecurityConfig(
    @Body() dto: UpdateAppConfigSecurityDto,
    @CurrentUser() user: User,
  ) {
    return await this.appConfigService.updateSecurityConfig(dto, user);
  }

  @Permissions([
    { resource: RESSOURCE.notifications_config, actions: [ACTION.manage] },
  ])
  @Patch('notifications')
  async updateNotificationsConfig(
    @Body() dto: UpdateAppConfigNotificationsDto,
    @CurrentUser() user: User,
  ) {
    return await this.appConfigService.updateNotificationsConfig(dto, user);
  }

  // Must always be reachable, maintenance or not — otherwise turning the
  // toggle on has no way back off except a direct DB write.
  @BypassMaintenance()
  @Permissions([
    { resource: RESSOURCE.maintenance_config, actions: [ACTION.manage] },
  ])
  @Patch('maintenance')
  async updateMaintenanceConfig(
    @Body() dto: UpdateAppConfigMaintenanceDto,
    @CurrentUser() user: User,
  ) {
    return await this.appConfigService.updateMaintenanceConfig(dto, user);
  }
}
