// src/modules/auth/constants/auth.constants.ts

const SALT_ROUNDS = 10;

// Cookie expirations
const EXPIRED_COOKIE_ACCESS = 1000 * 60 * 15; // 15 minutes (more secure)
const EXPIRED_COOKIE_REFRESH = 1000 * 60 * 60 * 24 * 7; // 7 days

// Email confirmation - 24 hours is standard
const EXPIRED_CONFIRM_EMAIL = 1000 * 60 * 60 * 24; // 24 hours

const EXPIRED_CHANGE_EMAIL = 1000 * 60 * 15; // 15 minutes

// Password reset magic link - 15 minutes is good
const EXPIRED_RESET_PASSWORD = 1000 * 60 * 15; // 15 minutes

// OTP expirations - should be SHORT
const EXPIRED_OTP_EMAIL = 1000 * 60 * 15; // 15 minutes
const EXPIRED_OTP_SMS = 1000 * 60 * 15; // 15 minutes

// TOTP settings - for code generation
const TOTP_PERIOD = 30; // 30 seconds - how often code changes
const TOTP_WINDOW = 1; // Allow 1 step before/after for clock drift

// Forced password reset token expiration - 1 hour is reasonable
const EXPIRED_FORCED_PASSWORD_RESET = 1000 * 60 * 60; // 1 hour

// Inivation link expiration - 24 hours is standard
const EXPIRED_INVITATION_LINK = 1000 * 60 * 60 * 24; // 24 hours

// A refresh token is single-use — verifyRefreshToken revokes it the moment
// it's redeemed. Without this window, two requests that both hold the same
// still-valid-looking cookie and race to redeem it (two tabs open on the
// same session, or the client firing a retried request while a queued one
// is also in flight) always produce one winner and one hard failure: the
// loser gets "Invalid refresh token" and is bounced to the login page even
// though the session itself is perfectly fine. Letting a redemption that
// lands within this many milliseconds of the *first* redemption also
// succeed closes that gap; a redemption after it is treated as a genuine
// replay of an already-consumed token. Short enough that it does not
// meaningfully extend a stolen token's usable window (that window is set by
// how fast the legitimate client redeems it, not by this constant).
const REFRESH_TOKEN_REUSE_GRACE_MS = 1000 * 10; // 10 seconds

const SECURITY_TIPS = [
  'Use a strong password with a mix of uppercase, lowercase, numbers, and symbols',
  'Never share your password with anyone, including support staff',
  'Avoid using easily guessable information like birthdate or names',
  'Consider enabling two-factor authentication for extra security',
];

export {
  SALT_ROUNDS,
  EXPIRED_COOKIE_ACCESS,
  EXPIRED_COOKIE_REFRESH,
  EXPIRED_CONFIRM_EMAIL,
  EXPIRED_CHANGE_EMAIL,
  EXPIRED_RESET_PASSWORD,
  EXPIRED_OTP_EMAIL,
  EXPIRED_OTP_SMS,
  TOTP_PERIOD,
  TOTP_WINDOW,
  SECURITY_TIPS,
  EXPIRED_FORCED_PASSWORD_RESET,
  EXPIRED_INVITATION_LINK,
  REFRESH_TOKEN_REUSE_GRACE_MS,
};
