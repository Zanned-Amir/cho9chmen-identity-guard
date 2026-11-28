import { Injectable, type ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { OAUTH_PROVIDER, type BaseOAuthState } from '../types/outh.type';
import { handleOAuthGuardFailure } from './oauth-guard-failure.util';

@Injectable()
export class FacebookAuthGuard extends AuthGuard('facebook') {
  constructor(private readonly configService: ConfigService) {
    super();
  }

  getAuthenticateOptions(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest() as Request;

    const deviceFingerprint =
      request.headers['x-device-fingerprint'] ||
      (request.query.device_fingerprint as string) ||
      null;
    const type = request.headers['x-auth-type'] || (request.query.auth_type as string) || 'none';

    const action = request.headers['x-action'] || (request.query.action as string) || null;

    const user_id = request.headers['x-user-id'] || (request.query.user_id as string) || null;

    const link_token =
      request.headers['x-link-token'] || (request.query.link_token as string) || null;

    // Which app the session belongs to. BaseOAuthState has always
    // declared this and oAuthCallBack reads it, but no guard ever put it
    // in the state — so it arrived undefined and every OAuth login,
    // backoffice included, silently fell back to a customer session.
    const login_scope =
      request.headers['x-login-scope'] || (request.query.login_scope as string) || 'customer';

    // Where to send the browser once the session cookies are set. Without
    // it the callback answers with JSON and the user is left staring at an
    // API response instead of being returned to the storefront.
    const redirect = (request.query.redirect as string) || null;

    // Always create state parameter with all data
    const state = Buffer.from(
      JSON.stringify({
        device_fingerprint: deviceFingerprint,
        auth_type: type,
        action: action,
        user_id: user_id,
        link_token: link_token,
        login_scope: login_scope,
        redirect: redirect,
      } as BaseOAuthState)
    ).toString('base64');

    return { state };
  }

  /** Consent denied, invalid/expired state, or the strategy's own
   * validate() threw (account couldn't be created, email unverified…) —
   * see handleOAuthGuardFailure for why this redirects instead of the
   * default throw-to-JSON-blob behaviour. */
  handleRequest<TUser = any>(
    err: any,
    user: any,
    info: any,
    context: ExecutionContext,
  ): TUser {
    if (err || !user) {
      const response = context.switchToHttp().getResponse<Response>();
      return handleOAuthGuardFailure(
        this.configService,
        OAUTH_PROVIDER.facebook,
        err,
        info,
        response,
      ) as TUser;
    }
    return user;
  }
}
