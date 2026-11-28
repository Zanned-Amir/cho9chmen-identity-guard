import axios from "axios";
import { api } from "@/lib/axios";
import { apiErrorMessage } from "@/lib/api-error";

export type LoginScope = "customer" | "backoffice";

export interface Role {
  id: number;
  name: string;
  label: string;
  permissions: string[];
  scopes: string[];
  is_internal: boolean;
  level: number;
}

export interface Me {
  id: number;
  email: string;
  full_name: string;
  /** Optional — never required to place an order; checkout has its own delivery phone. */
  phone_number: string | null;
  status: string;
  is_verified: boolean;
  is_m2fa_enabled: boolean;
  roles: Role[];
  /** True once the customer has completed OR skipped the onboarding flow.
   *
   * A real column on the user (User.on_boarding_completed), written by the
   * onboarding endpoints — not derived from settings — so login,
   * registration and /auth/me all carry it without joining anything.
   *
   * Optional for resilience against an older backend; absent is treated
   * as "not completed", which errs toward showing the flow rather than
   * silently skipping it. */
  on_boarding_completed?: boolean;
  /** Only present when explicitly requested (?include_settings=true). */
  settings?: MySettings;
}

export interface AuthResult {
  actions: string[];
  meta: { is_m2fa_required?: boolean; [key: string]: unknown };
  me: Me;
}

export const ONBOARDING_STATUS = {
  /** Shown to the customer, not yet resolved. */
  triggered: "triggered",
  /** Answered through to the end. */
  completed: "completed",
  /** Dismissed — a real decision, and one that stops the flow reappearing
   * just as firmly as completing it does. */
  skipped: "skipped",
} as const;
export type OnboardingStatus =
  (typeof ONBOARDING_STATUS)[keyof typeof ONBOARDING_STATUS];

/** Mirrors OnboardingState in
 * backend/src/modules/identity/users/types/users.types.ts.
 *
 * Three distinct moments, because collapsing them loses information:
 * `triggered_at` (first shown — lets you see who started and never
 * finished), `resolved_at` (completed or skipped, per `status`), and
 * `updated_at` (answers edited later, a different event from first
 * resolving them). */
export interface OnboardingState {
  status: OnboardingStatus;
  triggered_at: string | null;
  resolved_at: string | null;
  updated_at: string | null;
  styles: string[];
  categories: number[];
  liked_products: number[];
  skipped_products: number[];
}

/** Marketing consent only — deliberately narrow. Onboarding has its own
 * field rather than living in here: it's lifecycle, not consent.
 *
 * A key that isn't declared here (and in UserPreferencesDto on the
 * backend) is silently stripped by the global ValidationPipe's
 * `whitelist: true` before it ever reaches the database. */
export interface UserPreferences {
  // Storefront — marketing consent (Mon compte > Paramètres).
  newsletter?: boolean;
  personalized_offers?: boolean;

  // Backoffice — per-admin notification opt-ins (Réglages >
  // Notifications). Same column, different audience: a given user only
  // ever has one group of these populated.
  notify_new_order?: boolean;
  notify_low_stock?: boolean;
  notify_review?: boolean;
  notify_payment_failed?: boolean;
  notify_weekly_summary?: boolean;
}

export interface MySettings {
  theme: "light" | "dark";
  language: "fr" | "en" | "ar" | "tn";
  notifications_enabled: boolean;
  preferences: UserPreferences;
  /** Null until the flow has been shown to this customer at least once. */
  onboarding: OnboardingState | null;
}

interface Envelope<T> {
  data: T;
  server_meta: { success: boolean; statusCode: number; timestamp: string };
}

const unwrap = <T>(promise: Promise<{ data: Envelope<T> }>) =>
  promise.then((response) => response.data.data);

// Several auth endpoints (forgot-password, resend-verification, ...) throw
// NestJS's NotFoundException("User not found") for an email that isn't
// registered. Callers use this to show a specific message instead of a
// generic "something went wrong" one.
export function isUserNotFoundError(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404;
}

export interface CooldownInfo {
  message: string;
  retryAfterSeconds?: number;
}

// The forgot-password/resend-verification/m2fa-otp endpoints are cooldown-
// limited server-side (assertCooldown in auth.service.ts) and answer with
// HTTP 429 + { message, code: 'EMAIL_RESEND_COOLDOWN', metadata: {
// retry_after_seconds, can_resend_at } } when called again too soon.
// Note: AllExceptionsFilter only includes that `metadata` in non-production
// responses (production strips the `details` envelope down to just
// `message`) — retryAfterSeconds is best-effort, always fall back to
// showing `message` alone.
export function getCooldownInfo(error: unknown): CooldownInfo | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 429) {
    return null;
  }

  const data = error.response.data as {
    message?: string;
    details?: { metadata?: { retry_after_seconds?: number } };
  };

  return {
    message: data.message ?? "Veuillez patienter avant de réessayer.",
    retryAfterSeconds: data.details?.metadata?.retry_after_seconds,
  };
}

export function formatCooldownMessage(info: CooldownInfo): string {
  if (info.retryAfterSeconds) {
    return `Veuillez patienter ${info.retryAfterSeconds}s avant de renvoyer un e-mail.`;
  }
  return info.message;
}

/** MM:SS for a resend button's countdown label — see useResendCooldown. */
export function formatCooldownTime(seconds: number): string {
  const min = String(Math.floor(seconds / 60)).padStart(2, "0");
  const sec = String(seconds % 60).padStart(2, "0");
  return `${min}:${sec}`;
}

// Backend literal messages thrown by assertUserAllowedForLogin /
// assertUserAllowedForLoginWithScope in auth.service.ts (all HTTP 401) —
// kept in English on the service (matches every other exception message in
// this codebase), translated here so the login pages can tell the user
// *why* they were rejected instead of always showing "wrong email or
// password". Wrong password / unknown email (400/404) deliberately stay
// merged into the generic message below — distinguishing those would let
// an attacker enumerate registered emails.
const LOGIN_STATUS_MESSAGES: Record<string, string> = {
  "Your account is suspended": "Votre compte a été suspendu.",
  "Your account is deleted": "Votre compte a été supprimé. Contactez le support.",
  "You do not have permission to access the backoffice":
    "Ce compte n'a pas accès à l'espace administrateur.",
  "You do not have permission to access the customer portal":
    "Ce compte n'a pas accès à l'espace client.",
};

interface LoginErrorBody {
  message?: string;
  // Only present outside production — AllExceptionsFilter strips `details`
  // (and everything nested under it) entirely on prod responses. The
  // reason/date below are a best-effort enrichment: shown whenever
  // available, silently omitted (falling back to the plain translated
  // message) when they're not — same "degrade gracefully in prod" contract
  // already used for the cooldown metadata in getCooldownInfo above.
  details?: {
    metadata?: {
      suspension_reason?: string | null;
      suspension_ends_at?: string | null;
    };
  };
}

/** Mirrors BACKOFFICE_IP_BLOCKED_CODE on the backend. */
export const BACKOFFICE_IP_BLOCKED = "BACKOFFICE_IP_BLOCKED";

export interface BackofficeIpBlock {
  clientIp: string | null;
  bypassAvailable: boolean;
}

/**
 * Recognises the backoffice network gate's refusal.
 *
 * It arrives as a 403 whose body carries a structured code, because from
 * the outside it is indistinguishable from "wrong password" — and telling
 * someone their credentials are wrong when the real problem is which
 * Wi-Fi they're on sends them off resetting a password that was fine.
 *
 * Returns null for every other error, including ordinary permission
 * failures, which also use 403.
 */
export function getBackofficeIpBlock(error: unknown): BackofficeIpBlock | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 403) return null;

  // AllExceptionsFilter flattens a thrown object: it lifts `.message` to
  // the top level as a plain string and puts the whole payload under
  // `details`. So the structured code lives there, not under `message` —
  // reading `message.code` matched nothing and the block went unnoticed.
  const body = error.response.data as {
    details?: { code?: string; client_ip?: string; bypass_available?: boolean };
  };
  const detail = body?.details;
  if (detail?.code !== BACKOFFICE_IP_BLOCKED) return null;

  return {
    clientIp: detail.client_ip ?? null,
    bypassAvailable: detail.bypass_available === true,
  };
}

export function getLoginErrorMessage(error: unknown): string {
  // Checked first: the network gate answers 403, which would otherwise
  // fall through to the credentials message below and send an admin off
  // resetting a password that was never the problem.
  if (getBackofficeIpBlock(error)) {
    // Says what happened and what to do, and nothing else. The address,
    // whether a bypass exists, and how to reach it are all details that
    // only help someone trying to get around the restriction.
    return "L'accès au backoffice est restreint depuis ce réseau. Connectez-vous depuis le réseau de l'entreprise.";
  }

  // Same reasoning as the IP-gate check above, for the other 403 this
  // login can now answer with: TurnstileGuard rejects *before* the
  // credentials are even checked, on an expired/failed anti-bot token —
  // nothing to do with the password. Without this, that fell through to
  // the generic "E-mail ou mot de passe incorrect." below, which reads as
  // a credentials problem and sends someone off resetting a password that
  // was never wrong — a dead end, since the real, retryable cause (just
  // solve the check again) never got shown.
  if (axios.isAxiosError(error) && error.response?.status === 403) {
    const message = (error.response.data as { message?: string } | undefined)
      ?.message;
    if (message) return message;
  }

  if (!axios.isAxiosError(error) || error.response?.status !== 401) {
    return "E-mail ou mot de passe incorrect.";
  }

  const data = error.response.data as LoginErrorBody;
  const backendMessage = data.message ?? "";
  const known = LOGIN_STATUS_MESSAGES[backendMessage];

  if (!known) {
    // Newer refusals carry a code (e.g. LOGIN_SCOPE_CUSTOMER_DENIED for a
    // staff account on the storefront) rather than one of the messages above.
    return (
      apiErrorMessage(error) ??
      "Votre compte ne peut pas se connecter pour le moment. Contactez le support."
    );
  }

  if (backendMessage === "Your account is suspended") {
    const { suspension_reason, suspension_ends_at } = data.details?.metadata ?? {};
    let message = known;
    if (suspension_reason) message += ` Motif : ${suspension_reason}.`;
    if (suspension_ends_at) {
      message += ` Réactivation possible le ${new Date(suspension_ends_at).toLocaleDateString("fr-FR")}.`;
    }
    return message;
  }

  return known;
}

export const authApi = {
  login: (payload: {
    email: string;
    password: string;
    login_scope: LoginScope;
    turnstile_token?: string;
  }) => unwrap<AuthResult>(api.post("/auth/c/login", payload)),

  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    phone_number?: string;
    turnstile_token?: string;
  }) => unwrap<AuthResult>(api.post("/auth/c/register", payload)),

  logout: () => unwrap<boolean>(api.post("/auth/c/logout")),
  logoutAll: () => unwrap<boolean>(api.post("/auth/c/logout-all")),

  // include_roles is required — GET /auth/me omits the roles relation
  // (and therefore permissions/is_internal) unless explicitly asked for.
  me: () =>
    unwrap<Me>(api.get("/auth/me", { params: { include_roles: true } })),

  // Password reset — link flow is the active default (see ForgetPasswordPage).
  // cooldown_seconds is the real server-enforced wait (AuthService
  // .assertCooldown) — pages seed their resend countdown from this rather
  // than a hardcoded guess.
  forgotPasswordByLink: (email: string) =>
    unwrap<{ message: string; cooldown_seconds?: number }>(
      api.post("/auth/forget-password/link", { email }),
    ),
  resetPasswordByLink: (token: string, new_password: string) =>
    unwrap<{ message: string }>(
      api.post("/auth/reset-password/link", { token, new_password }),
    ),

  // Accept invitation — public, token-based, sent by an admin's
  // "Inviter un membre" (see users/invite/backoffice-member on the
  // backend). Same {token, new_password} shape as reset-password/link.
  acceptInvitation: (token: string, new_password: string) =>
    unwrap<{ message: string }>(
      api.post("/auth/accept-invitation", { token, new_password }),
    ),

  // OTP variants — wired for completeness, not called by any page in v1.
  forgotPasswordByOtp: (email: string) =>
    unwrap<{ message: string; token: string; cooldown_seconds?: number }>(
      api.post("/auth/forget-password/otp", { email }),
    ),
  resetPasswordByOtp: (token: string, otp_code: string, new_password: string) =>
    unwrap<{ message: string }>(
      api.post("/auth/reset-password/otp", { token, otp_code, new_password }),
    ),

  // Email verification — link flow is the active default (see VerifyEmailPage).
  sendVerifyEmailLink: (email: string) =>
    unwrap<{ message: string; cooldown_seconds?: number }>(
      api.post("/auth/send-verify-email/link", { email }),
    ),
  confirmEmailLink: (token: string) =>
    unwrap<{ message: string }>(api.post("/auth/confirm-email/link", { token })),

  sendVerifyEmailOtp: (email: string) =>
    unwrap<{ message: string; token: string; cooldown_seconds?: number }>(
      api.post("/auth/send-verify-email/otp", { email }),
    ),
  confirmEmailOtp: (token: string, otp_code: string) =>
    unwrap<{ message: string }>(
      api.post("/auth/confirm-email/otp", { token, otp_code }),
    ),

  // M2FA — used post-login when meta.is_m2fa_required is true. The
  // "authentication" cookie is already set (partially authenticated) at
  // this point, so both calls ride on it automatically via withCredentials.
  sendM2faOtp: () =>
    unwrap<{ token: string; expires_at: string; cooldown_seconds?: number }>(
      api.post("/auth/m2fa/send-m2fa-otp"),
    ),
  verifyM2faOtp: (payload: { otp_code: string; token: string }) =>
    // Cookie auth_type: the endpoint sets fresh cookies and returns no body —
    // callers must follow up with authApi.me() to get the refreshed user.
    unwrap<undefined>(
      api.post("/auth/m2fa/verify-m2fa-otp", { ...payload, auth_type: "cookie" }),
    ),

  // ─── Own profile (Paramètres > Profil) ────────────────────────────────

  updateProfile: (payload: { full_name?: string; phone_number?: string }) =>
    unwrap<Me>(api.patch("/auth/me", payload)),

  // Self-service password change (requires the current password) — distinct
  // from the magic-link reset flow. logout_all revokes every other session.
  changePassword: (payload: {
    current_password: string;
    new_password: string;
    logout_all?: boolean;
  }) =>
    unwrap<{ message: string }>(
      api.post("/auth/change-password", { logout_all: false, ...payload }),
    ),

  sendChangeEmail: (payload: { new_email: string; password: string }) =>
    unwrap<{ message: string }>(api.post("/auth/me/send-change-email", payload)),

  getMySettings: () => unwrap<MySettings>(api.get("/auth/me/settings")),

  updateMySettings: (payload: Partial<MySettings>) =>
    unwrap<MySettings>(api.patch("/auth/me/settings", payload)),

  // Avatar — self-service (users/me/avatar/*), distinct from the
  // admin-on-others uploadUserAvatar(:id) endpoints.
  getMyAvatar: () =>
    unwrap<{ url: string | null; data: unknown }>(api.get("/users/me/avatar")),

  uploadMyAvatar: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return unwrap<{ url: string }>(
      api.post("/users/me/avatar/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      }),
    );
  },

  deleteMyAvatar: () => unwrap<void>(api.delete("/users/me/avatar")),
};
