import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Public } from 'src/common/decorator/public.decorator';
import { GetSessionData } from 'src/common/decorator/session-data.decorator';
import { RequireBackofficeNetwork } from 'src/common/decorator/backoffice-network.decorator';
import { BackofficeNetworkGuard } from 'src/common/guards/backoffice-network.guard';
import { SessionDto } from '../../auth/dto/session.dto';
import { GoogleMobileLoginDto } from './dto/google-mobile-login.dto';
import { OauthMobileService } from './oauth-mobile.service';

/**
 * OAuth for native apps, on its own route namespace.
 *
 * Separate from OauthController because the two flows share almost no
 * shape: that one is GET redirects with Passport guards, browser state and
 * a Location header at the end; this one is a plain POST that takes a
 * token the device already holds. Mixing them left a lone POST sitting
 * among a dozen redirect handlers, obscuring that mobile sign-in is a
 * different mechanism rather than another provider.
 *
 * `oauth/mobile/<provider>` rather than `oauth/<provider>/mobile`: the
 * namespace is what varies here, and Apple sign-in — the obvious next one
 * for an iOS build — slots in beside Google without touching the web
 * controller at all.
 */
@Controller('oauth/mobile')
export class OauthMobileController {
  constructor(private readonly oauthMobileService: OauthMobileService) {}

  /**
   * Exchanges the id_token Google's native SDK hands the app for the same
   * token pair /auth/h/login returns.
   *
   * Carries the same network gate as the password login and the browser
   * callback. Without it, an admin refused at /auth/h/login could sign in
   * through Google instead and get an identical staff session — the gate
   * would only start biting on their next request.
   */
  @Public()
  @UseGuards(BackofficeNetworkGuard)
  @RequireBackofficeNetwork()
  @Post('google')
  @HttpCode(HttpStatus.OK)
  async loginWithGoogle(
    @Body() dto: GoogleMobileLoginDto,
    @GetSessionData() sessionData: SessionDto,
  ) {
    return await this.oauthMobileService.loginWithGoogleIdToken(
      dto,
      sessionData,
    );
  }
}
