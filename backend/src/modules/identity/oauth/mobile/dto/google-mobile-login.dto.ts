import { IsIn, IsNotEmpty, IsString } from 'class-validator';

/**
 * Native Google sign-in, for the Expo staff app.
 *
 * The browser redirect flow (`GET oauth/google/login` -> `callback`) does
 * not fit a phone: it ends by either setting cookies the app cannot hold
 * or returning JSON to a browser tab the app cannot read. A native app
 * instead gets an `id_token` straight from Google's own SDK and posts it
 * here, which is the flow RFC 8252 recommends and avoids passing tokens
 * through a custom URL scheme another app could claim.
 */
export class GoogleMobileLoginDto {
  /** The JWT from Google. Verified server-side against our own client ids
   * — never trusted as sent. */
  @IsNotEmpty()
  @IsString()
  id_token: string;

  @IsIn(['backoffice', 'customer'], {
    message: 'login_scope must be either backoffice or customer',
  })
  login_scope: 'backoffice' | 'customer';
}
