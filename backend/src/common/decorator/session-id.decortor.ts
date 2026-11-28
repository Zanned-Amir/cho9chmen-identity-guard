import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

const SessionId = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): number | null => {
    const request = ctx.switchToHttp().getRequest();
    const fromUser = Number(request.user?.session_id);
    if (Number.isFinite(fromUser) && fromUser > 0) {
      return fromUser;
    }

    const fromHeader = Number(request.headers['x-session-id']);
    if (Number.isFinite(fromHeader) && fromHeader > 0) {
      return fromHeader;
    }

    return null;
  },
);

export { SessionId };
