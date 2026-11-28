import {
  Body,
  Delete,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  MessageEvent,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  Sse,
} from '@nestjs/common';
import { Observable, interval, merge } from 'rxjs';
import { map } from 'rxjs/operators';
import { SseConnectionRegistry } from './in-app/sse-connection-registry.service';
import { SSE_EVENT_TYPES } from './constants/notification.constants';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import { User } from 'src/modules/identity/users/entities/user.entity';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_SCOPES,
  NOTIFICATION_TEMPLATES_TYPES,
  NotifyInput,
} from './types/notification.types';
import { NotificationService } from './notification.service';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import { Blocked } from 'src/common/decorator/blocked.decorator';
import { PushDeviceService } from 'src/modules/integrations/push/push-device.service';
import {
  RegisterPushDeviceDto,
  UnregisterPushDeviceDto,
} from 'src/modules/integrations/push/dto/register-push-device.dto';

import { Notification } from 'src/modules/platform/notification/in-app/entities/notification.entity';
import { AuditLog } from 'src/common/decorator/audit-log.decorator';
@Controller('notifications')
export class NotificationController {
  constructor(
    private readonly registry: SseConnectionRegistry,
    private readonly notificationService: NotificationService,
    private readonly pushDeviceService: PushDeviceService,
  ) {}

  // Push device registration for the Expo staff app (mobile/staff).
  //
  // Deliberately no @Permissions: these three are self-service, scoped to
  // the caller's own devices by CurrentUser, and gating them behind
  // notification:read would mean a staff member who can act on orders but
  // was never granted the notification resource silently receives nothing.
  // Being authenticated is the whole requirement.
  @Post('devices')
  @HttpCode(HttpStatus.OK)
  async registerPushDevice(
    @Body() dto: RegisterPushDeviceDto,
    @CurrentUser() user: User,
  ) {
    return await this.pushDeviceService.registerPushDevice(dto, user.id);
  }

  @Delete('devices')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unregisterPushDevice(
    @Body() dto: UnregisterPushDeviceDto,
    @CurrentUser() user: User,
  ) {
    return await this.pushDeviceService.unregisterPushDevice(dto, user.id);
  }

  @Get('devices')
  async getPushDevices(@CurrentUser() user: User) {
    return await this.pushDeviceService.getPushDevicesForUser(user.id);
  }

  @Permissions([{ resource: RESSOURCE.notification, actions: [ACTION.read] }])
  @Sse('stream')
  stream(@CurrentUser() user: User): Observable<MessageEvent> {
    const userId = user.id;

    const userStream$ = this.registry.createUserStream(userId);

    const heartbeat$: Observable<MessageEvent> = interval(25_000).pipe(
      map(
        (): MessageEvent => ({
          type: SSE_EVENT_TYPES.HEARTBEAT,
          data: { ts: new Date().toISOString() },
        }),
      ),
    );

    return merge(userStream$, heartbeat$);
  }

  @Blocked()
  @Get('/test-notify')
  async testNotify() {
    const input: NotifyInput<typeof NOTIFICATION_TEMPLATES_TYPES.SYSTEM_ALERT> =
      {
        channel: NOTIFICATION_CHANNELS.IN_APP,
        type: NOTIFICATION_TEMPLATES_TYPES.SYSTEM_ALERT,
        scopes: [NOTIFICATION_SCOPES.BACKOFFICE],
        data: {
          message: 'This is a test notification sent to all admins.',
          level: 'info',
        },
      };
    await this.notificationService.notify(input);
  }

  @Permissions([{ resource: RESSOURCE.notification, actions: [ACTION.read] }])
  @Get('/feed')
  async getFeed(@Paginate() query: PaginateQuery, @CurrentUser() user: User) {
    return await this.notificationService.getFeed(query, user);
  }

  @Permissions([{ resource: RESSOURCE.notification, actions: [ACTION.read] }])
  @Get('/unread-count')
  async getUnreadCount(@CurrentUser() user: User) {
    return await this.notificationService.getUnreadCount(user);
  }

  @Permissions([{ resource: RESSOURCE.notification, actions: [ACTION.update] }])
  @Patch(':id/read')
  async markRead(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
  ) {
    return await this.notificationService.markRead(id, user);
  }

  @Permissions([{ resource: RESSOURCE.notification, actions: [ACTION.update] }])
  @Patch('read-all')
  async markAllRead(@CurrentUser() user: User) {
    return await this.notificationService.markAllRead(user);
  }

  @Permissions([
    { resource: RESSOURCE.notification, actions: [ACTION.delete] },
    { resource: RESSOURCE.admin, actions: [ACTION.delete] },
  ])
  @AuditLog({ action: 'resource_delete', target: 'notification', entity: Notification })
  @Delete('admin/:id')
  async deleteNotification(@Param('id', ParseIntPipe) id: number) {
    return await this.notificationService.deleteNotification(id);
  }

  @Permissions([
    { resource: RESSOURCE.notification, actions: [ACTION.read] },
    { resource: RESSOURCE.admin, actions: [ACTION.read] },
  ])
  @Get('debug/count/connection')
  async countConnections() {
    return {
      activeUserIds: this.registry.getActiveUserIds(),
    };
  }
}
