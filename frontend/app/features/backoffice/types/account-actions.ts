/**
 * Shared payload shapes for the two account-moderation actions available on
 * any User row — backoffice member OR storefront customer, same underlying
 * `users` table and the same POST /users/:id/suspend and
 * POST /users/:id/reset-password endpoints either way (see
 * UsersController/UsersService). Kept in one place so the shared
 * SuspendUserModal/ResetUserPasswordModal components serve both features
 * instead of each maintaining its own near-identical copy.
 */

/** Mirrors the backend's SuspendUserDto exactly. */
export interface SuspendUserPayload {
  reason: string;
  is_permanent: boolean;
  suspension_ends_at?: string | null; // required unless is_permanent
}

/** Mirrors the backend's ResetUserPasswordDto exactly. */
export interface ResetUserPasswordPayload {
  auto_generate_password: boolean;
  // required unless auto_generate_password
  new_password?: string;
  // Omitted (not false) defaults to true server-side — the safer default
  // for a password the account holder didn't choose themselves.
  force_password_change?: boolean;
}
