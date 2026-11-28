import type { Request, Response } from 'express';

import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';

import { Public } from '../decorator/public.decorator';
import { BackofficeBypassDto } from '../dto/backoffice-bypass.dto';
import {
  BackofficeIpAccessService,
  BACKOFFICE_BYPASS_COOKIE,
} from '../services/backoffice-ip-access.service';

/**
 * The developer door in the backoffice network gate.
 *
 * `@Public()` on purpose: someone locked out by the IP gate may not be
 * signed in yet, and even if they are, this is the one endpoint that has
 * to answer while their session is being refused everywhere else.
 *
 * Answering the challenge grants nothing by itself. It only marks the
 * browser as having passed the network check — the caller still needs a
 * real staff session and the right permissions for anything they do next.
 */
@Controller('backoffice-access')
export class BackofficeAccessController {
  private readonly logger = new Logger(BackofficeAccessController.name);

  constructor(private readonly access: BackofficeIpAccessService) {}

  /**
   * What the client needs to render the right screen: is the gate even on,
   * does this caller pass it, and is a bypass code configured at all
   * (offering the prompt when no code exists would be a dead end).
   */
  @Public()
  @Get('status')
  status(@Req() request: Request) {
    const ip = this.access.resolveClientIp(request);
    const bypassCookie = request.cookies?.[BACKOFFICE_BYPASS_COOKIE];

    return {
      enabled: this.access.isEnabled(),
      client_ip: ip,
      ip_allowed: this.access.isIpAllowed(ip),
      bypass_available: this.access.hasBypassCode(),
      bypass_active: this.access.verifyBypassToken(bypassCookie),
      allowed_range_count: this.access.allowedRangeCount(),
    };
  }

  @Public()
  @Post('bypass')
  @HttpCode(HttpStatus.OK)
  bypass(
    @Body() dto: BackofficeBypassDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const ip = this.access.resolveClientIp(request);

    if (!this.access.verifyBypassCode(dto.code)) {
      // Logged with the address, because a run of these from one place is
      // exactly the signal worth noticing.
      this.logger.warn(
        `Backoffice bypass code refused from ${ip ?? 'an unknown address'}`,
      );
      throw new UnauthorizedException('Invalid developer access code');
    }

    const { token, maxAgeMs } = this.access.mintBypassToken();

    response.cookie(BACKOFFICE_BYPASS_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: maxAgeMs,
      path: '/',
    });

    this.logger.warn(
      `Backoffice bypass granted to ${ip ?? 'an unknown address'} for ${Math.round(maxAgeMs / 3_600_000)}h`,
    );

    return { granted: true, expires_in_ms: maxAgeMs };
  }

  /** Hands the grant back early — "I'm back on the office network". */
  @Public()
  @Post('bypass/revoke')
  @HttpCode(HttpStatus.OK)
  revoke(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(BACKOFFICE_BYPASS_COOKIE, { path: '/' });
    return { granted: false };
  }
}
