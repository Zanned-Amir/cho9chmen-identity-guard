import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import type { Socket } from 'socket.io';

/**
 * Emits handler errors back to the client on the `exception` event instead
 * of dropping them. Validation pipes throw HttpException, so those are
 * caught too.
 */
@Catch(WsException, HttpException)
export class WsExceptionFilter implements ExceptionFilter {
  catch(exception: WsException | HttpException, host: ArgumentsHost) {
    const client = host.switchToWs().getClient<Socket>();

    const payload =
      exception instanceof WsException ? exception.getError() : exception.getResponse();

    client.emit('exception', {
      status: 'error',
      error: typeof payload === 'string' ? { message: payload } : payload,
      timestamp: new Date().toISOString(),
    });
  }
}
