import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import * as requestIp from 'request-ip';
import type { SessionDto } from 'src/modules/identity/auth/dto/session.dto';

/** One header value as a plain string. Express hands back `string[]` for
 * a header sent more than once, which would otherwise land in the column
 * as "[object Object]". */
function readHeader(request: Request, name: string): string | null {
  const value = request.headers[name];
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export const GetSessionData = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): SessionDto => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const userAgentHeader = request.headers['user-agent'];
    const userAgent = Array.isArray(userAgentHeader)
      ? userAgentHeader.join(' ')
      : (userAgentHeader ?? null);

    const declaredType = request.headers['x-device-type'];

    return {
      user_agent: userAgent,
      // Trusted only as a *hint*: it names the shape of the client, not
      // who it is, and AuthService still falls back to parsing the UA when
      // it is absent or not one of the values it recognises.
      device_type: Array.isArray(declaredType)
        ? (declaredType[0] ?? null)
        : (declaredType ?? null),
      ip_address: requestIp.getClientIp(request),
      device_name: readHeader(request, 'x-device-name'),
      device_fingerprint:
        (request.headers['x-device-fingerprint'] as string) ||
        (request.body?.device_fingerprint as string) ||
        null,
    } as SessionDto;
  },
);
