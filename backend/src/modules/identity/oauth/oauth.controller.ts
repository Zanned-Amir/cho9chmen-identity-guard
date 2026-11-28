import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { OauthService } from './oauth.service';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import { SessionDto } from '../auth/dto/session.dto';

import type { User } from '../users/entities/user.entity';

import type { Response } from 'express';

import type { OAuthProfile } from './types/oauth-provider.interface';
import { OAUTH_PROVIDER, isOAuthFailureMarker } from './types/outh.type';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { GithubAuthGuard } from './guards/github-auth.guard';
import { FacebookAuthGuard } from './guards/facebook-auth.guard';
import { UpdateOAuthDto } from './dto/update-oauth.dto';
import { Public } from 'src/common/decorator/public.decorator';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import { GetSessionData } from 'src/common/decorator/session-data.decorator';
import { GetOAuthProfile } from 'src/common/decorator/oauth-profile.decorator';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from '../auth/types/auth.types';
import { ConfigService } from '@nestjs/config';
import { handleOAuthGuardFailure } from './guards/oauth-guard-failure.util';
import { BackofficeNetworkGuard } from 'src/common/guards/backoffice-network.guard';
import { RequireBackofficeNetwork } from 'src/common/decorator/backoffice-network.decorator';
@Controller('oauth')
export class OauthController {
  constructor(
    private readonly oauthService: OauthService,
    private readonly configService: ConfigService,
  ) {}

  /** Covers the one failure mode the guards can't: oAuthCallBack itself
   * throwing (malformed state — 'Invalid query parameters') AFTER the
   * guard already let the request through. Same redirect-not-throw
   * reasoning as handleOAuthGuardFailure, just invoked from inside a
   * normal controller method instead of a guard's handleRequest. */
  private redirectToOAuthError(
    provider: OAUTH_PROVIDER,
    error: unknown,
    res: Response,
  ) {
    handleOAuthGuardFailure(this.configService, provider, error, null, res);
  }

  // General OAuth Endpoints

  @Permissions([{ resource: RESSOURCE.oauth_account, actions: [ACTION.read] }])
  @Get('accounts')
  async getOAuthAccounts(@Paginate() query: PaginateQuery) {
    return await this.oauthService.getOAuthAccount(query);
  }

  @Permissions([{ resource: RESSOURCE.oauth_account, actions: [ACTION.read] }])
  @Get('accounts/:id')
  async getOAuthAccountById(@Param('id', ParseIntPipe) id: number) {
    return await this.oauthService.getOAuthAccountById(id);
  }

  @Permissions([
    { resource: RESSOURCE.oauth_account, actions: [ACTION.delete] },
  ])
  @Post('accounts/:id/delete')
  async deleteOAuthAccount(@Param('id', ParseIntPipe) id: number) {
    return await this.oauthService.deleteOAuthAccount(id);
  }

  @Permissions([
    { resource: RESSOURCE.oauth_account, actions: [ACTION.update] },
  ])
  @Patch('accounts/:id')
  async updateOAuthAccount(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOAuthDto,
  ) {
    return await this.oauthService.updateOAuthAccount(id, dto);
  }

  // -----    Google OAuth     ----- //

  @Public()
  @UseGuards(GoogleAuthGuard)
  @Get('google/login')
  async googleLogin() {
    // The guard will handle state creation
    // This method won't actually be called due to Passport redirect
  }

  @Public()
  // The same network gate the password login carries. Without it, an
  // admin refused at /auth/c/login could simply sign in through a
  // provider instead and get an identical staff session — the gate would
  // only start biting on their *next* request, after the session existed.
  @UseGuards(GoogleAuthGuard, BackofficeNetworkGuard)
  @RequireBackofficeNetwork({
    onRefusal: 'redirect',
    oauthProvider: OAUTH_PROVIDER.google,
  })
  @Get('google/callback')
  async googleCallback(
    @CurrentUser() user: User,
    @Query('state') state: string,
    @GetSessionData() sessionData: SessionDto,
    @Res({ passthrough: true })
    res: Response,
    @GetOAuthProfile() oauth_profile: OAuthProfile,
  ) {
    if (isOAuthFailureMarker(user)) return;
    try {
      return await this.oauthService.oAuthCallBack(
        user,
        state,
        sessionData,
        res,
        OAUTH_PROVIDER.google,
        oauth_profile,
      );
    } catch (error) {
      // Only reachable with a malformed state (see oAuthCallBack's own
      // 'Invalid query parameters' — normal operation never hits this,
      // since we generate the state ourselves), but the same rule
      // applies as everywhere else here: never let it fall through to
      // the global filter as a raw JSON body.
      this.redirectToOAuthError(OAUTH_PROVIDER.google, error, res);
      return;
    }
  }

  @Permissions([
    { resource: RESSOURCE.oauth_account, actions: [ACTION.update] },
    {
      resource: RESSOURCE.me,
      actions: [ACTION.update],
    },
  ])
  @Get('google/link')
  async googleLink(@CurrentUser() user: User) {
    return await this.oauthService.linkOAuthAccount(
      user.id,
      OAUTH_PROVIDER.google,
    );
  }

  @Permissions([
    { resource: RESSOURCE.oauth_account, actions: [ACTION.update] },
    {
      resource: RESSOURCE.me,
      actions: [ACTION.update],
    },
  ])
  @Post('google/unlink')
  async googleUnlink(@CurrentUser() user: User) {
    return await this.oauthService.unlinkOAuthAccount(
      user.id,
      OAUTH_PROVIDER.google,
    );
  }

  // -----    Facebook OAuth     ----- //

  @Public()
  @UseGuards(FacebookAuthGuard)
  @Get('facebook/login')
  async facebookLogin() {
    // The guard will handle state creation
    // This method won't actually be called due to Passport redirect
  }

  @Public()
  // The same network gate the password login carries. Without it, an
  // admin refused at /auth/c/login could simply sign in through a
  // provider instead and get an identical staff session — the gate would
  // only start biting on their *next* request, after the session existed.
  @UseGuards(FacebookAuthGuard, BackofficeNetworkGuard)
  @RequireBackofficeNetwork({
    onRefusal: 'redirect',
    oauthProvider: OAUTH_PROVIDER.facebook,
  })
  @Get('facebook/callback')
  async facebookCallback(
    @CurrentUser() user: User,
    @Query('state') state: string,
    @GetSessionData() sessionData: SessionDto,
    @Res({ passthrough: true }) res: Response,
    @GetOAuthProfile() oauth_profile: OAuthProfile,
  ) {
    if (isOAuthFailureMarker(user)) return;
    try {
      return await this.oauthService.oAuthCallBack(
        user,
        state,
        sessionData,
        res,
        OAUTH_PROVIDER.facebook,
        oauth_profile,
      );
    } catch (error) {
      // Only reachable with a malformed state (see oAuthCallBack's own
      // 'Invalid query parameters' — normal operation never hits this,
      // since we generate the state ourselves), but the same rule
      // applies as everywhere else here: never let it fall through to
      // the global filter as a raw JSON body.
      this.redirectToOAuthError(OAUTH_PROVIDER.facebook, error, res);
      return;
    }
  }
  @Permissions([
    { resource: RESSOURCE.oauth_account, actions: [ACTION.update] },
    {
      resource: RESSOURCE.me,
      actions: [ACTION.update],
    },
  ])
  @Get('facebook/link')
  async facebookLink(@CurrentUser() user: User) {
    return await this.oauthService.linkOAuthAccount(
      user.id,
      OAUTH_PROVIDER.facebook,
    );
  }

  @Permissions([
    { resource: RESSOURCE.oauth_account, actions: [ACTION.update] },
    {
      resource: RESSOURCE.me,
      actions: [ACTION.update],
    },
  ])
  @Post('facebook/unlink')
  async facebookUnlink(@CurrentUser() user: User) {
    return await this.oauthService.unlinkOAuthAccount(
      user.id,
      OAUTH_PROVIDER.facebook,
    );
  }

  // -----    GitHub OAuth     ----- //
  @Public()
  @UseGuards(GithubAuthGuard)
  @Get('github/login')
  async githubLogin() {
    // The guard will handle state creation
    // This method won't actually be called due to Passport redirect
  }

  @Public()
  // The same network gate the password login carries. Without it, an
  // admin refused at /auth/c/login could simply sign in through a
  // provider instead and get an identical staff session — the gate would
  // only start biting on their *next* request, after the session existed.
  @UseGuards(GithubAuthGuard, BackofficeNetworkGuard)
  @RequireBackofficeNetwork({
    onRefusal: 'redirect',
    oauthProvider: OAUTH_PROVIDER.github,
  })
  @Get('github/callback')
  async githubCallback(
    @CurrentUser() user: User,
    @Query('state') state: string,
    @GetSessionData() sessionData: SessionDto,
    @Res({ passthrough: true }) res: Response,
    @GetOAuthProfile() oauth_profile: OAuthProfile,
  ) {
    if (isOAuthFailureMarker(user)) return;
    try {
      return await this.oauthService.oAuthCallBack(
        user,
        state,
        sessionData,
        res,
        OAUTH_PROVIDER.github,
        oauth_profile,
      );
    } catch (error) {
      // Only reachable with a malformed state (see oAuthCallBack's own
      // 'Invalid query parameters' — normal operation never hits this,
      // since we generate the state ourselves), but the same rule
      // applies as everywhere else here: never let it fall through to
      // the global filter as a raw JSON body.
      this.redirectToOAuthError(OAUTH_PROVIDER.github, error, res);
      return;
    }
  }

  @Permissions([
    { resource: RESSOURCE.oauth_account, actions: [ACTION.update] },
    {
      resource: RESSOURCE.me,
      actions: [ACTION.update],
    },
  ])
  @Get('github/link')
  async githubLink(@CurrentUser() user: User) {
    return await this.oauthService.linkOAuthAccount(
      user.id,
      OAUTH_PROVIDER.github,
    );
  }

  @Permissions([
    { resource: RESSOURCE.oauth_account, actions: [ACTION.update] },
    {
      resource: RESSOURCE.me,
      actions: [ACTION.update],
    },
  ])
  @Post('github/unlink')
  async githubUnlink(@CurrentUser() user: User) {
    return await this.oauthService.unlinkOAuthAccount(
      user.id,
      OAUTH_PROVIDER.github,
    );
  }
}
