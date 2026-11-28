import { Logger, UseFilters, UseGuards } from '@nestjs/common';
import {
  ConnectedSocket,
  type OnGatewayConnection,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server } from 'socket.io';
import { WsExceptionFilter } from 'src/common/filters/ws-exceptions.filter';
import { WsAuthorizationGuard } from 'src/modules/identity/auth/guards/ws-authorization.guard';
import {
  type AuthenticatedSocket,
  WsAuthMiddleware,
} from 'src/modules/identity/auth/ws/ws-auth.middleware';

export const userRoom = (userId: number) => `user:${userId}`;

/**
 * Example authenticated gateway on the `/realtime` namespace. Every socket
 * joins its user's room, so any instance can reach all of a user's tabs and
 * devices with `emitToUser` (the Redis adapter fans it out).
 *
 * Copy this shape for feature gateways: handshake auth in afterInit,
 * WsAuthorizationGuard + WsExceptionFilter on the class, @Permissions on
 * handlers as on HTTP routes.
 */
@WebSocketGateway({ namespace: '/realtime' })
@UseGuards(WsAuthorizationGuard)
@UseFilters(WsExceptionFilter)
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  private readonly server!: Server;

  constructor(private readonly wsAuth: WsAuthMiddleware) {}

  afterInit(server: Server) {
    server.use(this.wsAuth.use());
  }

  async handleConnection(socket: AuthenticatedSocket) {
    const user = socket.data.user;
    if (!user) return socket.disconnect(true);

    await socket.join(userRoom(user.id));
    this.logger.log(`Socket ${socket.id} connected (user ${user.id})`);
  }

  emitToUser(userId: number, event: string, payload: unknown) {
    this.server.to(userRoom(userId)).emit(event, payload);
  }

  @SubscribeMessage('ping')
  ping(@ConnectedSocket() socket: AuthenticatedSocket) {
    // Returned value is the client's ack: socket.emitWithAck('ping').
    return { user_id: socket.data.user?.id, at: new Date().toISOString() };
  }
}
