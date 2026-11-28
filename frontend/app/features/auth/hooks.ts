import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { suppressTokenRefresh } from "@/lib/interceptors";
import { useEffect, useState } from "react";
import { queryClient } from "@/lib/queryClient";
import { authApi, type LoginScope, type MySettings } from "./api";
import { useAuthStore } from "./store";
import { toast } from "sonner";

/**
 * Countdown + disabled-state for any "resend" button gated by a server
 * cooldown (AuthService.assertCooldown on the backend). Call `start(n)`
 * with the real cooldown_seconds the backend just returned — on a
 * successful send, or from a 429's own retry_after_seconds via
 * getCooldownInfo — never a guessed constant, so the button re-enables
 * exactly when the server will actually accept another request instead
 * of a UI-only wait that drifts from it.
 */
export function useResendCooldown() {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  return {
    secondsLeft,
    isCoolingDown: secondsLeft > 0,
    start: (seconds: number) => setSecondsLeft(Math.max(0, Math.floor(seconds))),
  };
}

export function useLogin(scope: LoginScope) {
  const setMe = useAuthStore((state) => state.setMe);

  return useMutation({
    mutationFn: (values: { email: string; password: string; turnstile_token?: string }) =>
      authApi.login({ ...values, login_scope: scope }),
    onSuccess: (result) => {
      // sessionStorage is scoped per-tab, not per-account — on a shared
      // computer, a leftover pending OTP from a previous, abandoned login
      // (different user) could otherwise get silently reused by
      // useM2faOtp's "already have a token, skip resend" check. Every
      // fresh login attempt starts a clean slate.
      writePendingM2faOtp(null);

      if (!result.meta.is_m2fa_required) {
        setMe(result.me);
      }
    },
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (values: {
      email: string;
      password: string;
      full_name: string;
      phone_number?: string;
      turnstile_token?: string;
    }) => authApi.register(values),
  });
}

/**
 * Signing out, with the feedback that goes with it.
 *
 * The toast lives in the hook rather than in each button because there are
 * four of them — the account sidebar, the storefront header menu, the mega
 * menu and the admin top bar — and only one told the user anything. Signing
 * out clears the session and the whole query cache, so the page changes
 * under you; without a message that reads as the app breaking rather than
 * as a deliberate action.
 *
 * `everywhere` hits /auth/c/logout-all, which revokes every session on
 * every device instead of just this one.
 */
function useLogoutMutation(everywhere: boolean) {
  const clear = useAuthStore((state) => state.clear);

  return useMutation({
    // Before the request, not after: the refresh cookie is already gone
    // by the time the response lands, and anything that 401s in between
    // would otherwise kick off a doomed refresh.
    onMutate: () => {
      suppressTokenRefresh();
      // An id, so the pending toast is replaced rather than stacked under
      // the result a moment later.
      toast.loading("Déconnexion…", { id: LOGOUT_TOAST_ID });
    },
    mutationFn: everywhere ? authApi.logoutAll : authApi.logout,
    onSuccess: () => {
      toast.success(
        everywhere
          ? "Déconnecté de tous vos appareils."
          : "Vous êtes déconnecté.",
        { id: LOGOUT_TOAST_ID },
      );
    },
    onError: () => {
      // The local session is cleared either way (see onSettled), so the
      // customer *is* signed out here — it is the server-side revocation
      // that failed, and on a shared machine that difference matters.
      toast.error(
        "Session fermée sur cet appareil, mais le serveur n'a pas répondu.",
        { id: LOGOUT_TOAST_ID },
      );
    },
    onSettled: () => {
      clear();
      // clear() drops every cache entry, and each still-mounted query
      // refetches immediately — which is why refresh has to be suppressed
      // above rather than here.
      queryClient.clear();
    },
  });
}

/** Shared so the pending toast becomes the result toast in place. */
const LOGOUT_TOAST_ID = "logout";

export function useLogout() {
  return useLogoutMutation(false);
}

/** Revokes every session — the "I lost my phone" door. */
export function useLogoutAll() {
  return useLogoutMutation(true);
}

export function useMe(
  enabled = true,
  options?: { retry?: number | boolean; retryDelay?: number },
) {
  const setMe = useAuthStore((state) => state.setMe);

  return useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      const me = await authApi.me();
      setMe(me);
      return me;
    },
    enabled,
    // A genuinely logged-out visitor hitting /me is the common case
    // everywhere this hook is used (nav/header auth checks, guarded
    // pages…) — retrying that would just slow down every one of them
    // before correctly landing on "not logged in". `false` stays the
    // default; OAuthCallbackPage overrides it (see its own comment).
    retry: options?.retry ?? false,
    retryDelay: options?.retryDelay,
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) => authApi.forgotPasswordByLink(email),
  });
}

// OTP variant — used by the storefront's reset-password flow (see
// ForgetPasswordPage's RESET_PASSWORD_MODE) via VerifyOtpPage.
export function useForgotPasswordOtp() {
  return useMutation({
    mutationFn: (email: string) => authApi.forgotPasswordByOtp(email),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (values: { token: string; new_password: string }) =>
      authApi.resetPasswordByLink(values.token, values.new_password),
  });
}

export function useResetPasswordOtp() {
  return useMutation({
    mutationFn: (values: {
      token: string;
      otp_code: string;
      new_password: string;
    }) =>
      authApi.resetPasswordByOtp(
        values.token,
        values.otp_code,
        values.new_password,
      ),
  });
}

export function useAcceptInvitation() {
  return useMutation({
    mutationFn: (values: { token: string; new_password: string }) =>
      authApi.acceptInvitation(values.token, values.new_password),
  });
}

export function useSendVerifyEmail() {
  return useMutation({
    mutationFn: (email: string) => authApi.sendVerifyEmailLink(email),
  });
}

// OTP variant — used by the storefront's verify-email flow via
// VerifyOtpPage (purpose=confirm-email).
export function useSendVerifyEmailOtp() {
  return useMutation({
    mutationFn: (email: string) => authApi.sendVerifyEmailOtp(email),
  });
}

export function useConfirmEmail() {
  return useMutation({
    mutationFn: (token: string) => authApi.confirmEmailLink(token),
  });
}

export function useConfirmEmailOtp() {
  return useMutation({
    mutationFn: (values: { token: string; otp_code: string }) =>
      authApi.confirmEmailOtp(values.token, values.otp_code),
  });
}

// ─── Own profile (Paramètres > Profil) ───────────────────────────────────

export function useUpdateProfile() {
  const setMe = useAuthStore((state) => state.setMe);
  return useMutation({
    mutationFn: (payload: { full_name?: string; phone_number?: string }) =>
      authApi.updateProfile(payload),
    // PATCH /auth/me answers with the bare user row — it has no
    // include_roles equivalent, so its `roles` is always absent. Storing
    // the response as-is therefore *erased* the roles the session had
    // already resolved, and every role-driven decision downstream (which
    // account menu to show, whether to offer the backoffice) silently
    // changed the moment someone edited their name. Keep what we already
    // know unless the response actually carries something newer.
    onSuccess: (me) =>
      setMe({ ...me, roles: me.roles ?? useAuthStore.getState().me?.roles ?? [] }),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (payload: {
      current_password: string;
      new_password: string;
      logout_all?: boolean;
    }) => authApi.changePassword(payload),
  });
}

export function useSendChangeEmail() {
  return useMutation({
    mutationFn: (payload: { new_email: string; password: string }) =>
      authApi.sendChangeEmail(payload),
  });
}

export function useMySettings() {
  return useQuery({
    queryKey: ["auth", "me", "settings"],
    queryFn: authApi.getMySettings,
  });
}

export function useUpdateMySettings() {
  const reactQueryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<MySettings>) => authApi.updateMySettings(payload),
    onSuccess: (data) => {
      reactQueryClient.setQueryData(["auth", "me", "settings"], data);
    },
  });
}

export function useMyAvatar() {
  return useQuery({
    queryKey: ["auth", "me", "avatar"],
    queryFn: authApi.getMyAvatar,
  });
}

export function useUploadMyAvatar() {
  const reactQueryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => authApi.uploadMyAvatar(file),
    onSuccess: () => {
      reactQueryClient.invalidateQueries({ queryKey: ["auth", "me", "avatar"] });
    },
  });
}

export function useDeleteMyAvatar() {
  const reactQueryClient = useQueryClient();
  return useMutation({
    mutationFn: () => authApi.deleteMyAvatar(),
    onSuccess: () => {
      reactQueryClient.invalidateQueries({ queryKey: ["auth", "me", "avatar"] });
    },
  });
}

const M2FA_OTP_STORAGE_KEY = "m2fa_otp_pending";

interface PendingM2faOtp {
  token: string;
  expiresAt: string; // ISO — mirrors the backend's Redis TTL (15 min)
}

// Persisted (not just component state) so the token survives a remount —
// a page reload, back/forward navigation, or React re-mounting the route —
// without silently re-triggering a send. Without this, a remount used to
// fire a fresh send-otp call on mount; if that call landed inside the
// backend's cooldown window (assertCooldown, auth.service.ts) it failed
// with 429 and never set a token, leaving the user stuck holding a
// perfectly valid, still-unexpired code with no token to submit it with.
function readPendingM2faOtp(): PendingM2faOtp | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(M2FA_OTP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingM2faOtp;
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writePendingM2faOtp(state: PendingM2faOtp | null) {
  if (typeof window === "undefined") return;
  try {
    if (state) {
      window.sessionStorage.setItem(M2FA_OTP_STORAGE_KEY, JSON.stringify(state));
    } else {
      window.sessionStorage.removeItem(M2FA_OTP_STORAGE_KEY);
    }
  } catch {
    // Private browsing / storage disabled — token just won't survive a
    // remount, same as before this fix.
  }
}

// Bundles the m2fa send+verify pair used after a login response comes back
// with meta.is_m2fa_required. `token` is restored from sessionStorage on
// init and only overwritten on a *successful* send — a failed resend
// (typically the 429 cooldown) leaves the previous, still-valid token in
// place instead of wiping it.
export function useM2faOtp() {
  const setMe = useAuthStore((state) => state.setMe);
  const [pending, setPending] = useState<PendingM2faOtp | null>(() =>
    readPendingM2faOtp(),
  );

  const send = useMutation({
    mutationFn: authApi.sendM2faOtp,
    onSuccess: (result) => {
      const next = { token: result.token, expiresAt: result.expires_at };
      setPending(next);
      writePendingM2faOtp(next);
    },
  });

  const verify = useMutation({
    mutationFn: (payload: { otp_code: string; token: string }) =>
      authApi.verifyM2faOtp(payload),
    onSuccess: async () => {
      setPending(null);
      writePendingM2faOtp(null);
      // verify-m2fa-otp (cookie mode) sets fresh cookies but returns no
      // body — fetch the now-fully-authenticated user explicitly.
      const me = await authApi.me();
      setMe(me);
    },
  });

  return { send, verify, token: pending?.token ?? null };
}
