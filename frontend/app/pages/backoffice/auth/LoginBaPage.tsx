import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button, Label, Checkbox } from "@/components/ui";
import { useLogin, useSendVerifyEmailOtp } from "@/features/auth/hooks";
import {
  getBackofficeIpBlock,
  getLoginErrorMessage,
  type BackofficeIpBlock,
} from "@/features/auth/api";
import { BackofficeBypassPrompt } from "@/features/backoffice/components/BackofficeBypassPrompt";
import { SocialAuthButtons } from "@/features/auth/components/SocialAuthButtons";
import { OAUTH_PROVIDERS } from "@/features/auth/oauth";
import { TurnstileWidget } from "@/components/common/TurnstileWidget";
import { usePublicStoreConfig } from "@/features/config/hooks";

const loginSchema = z.object({
  email: z.email("Veuillez saisir un e-mail valide."),
  password: z.string().min(8, "Minimum 8 caractères."),
  remember: z.boolean(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginBaPage() {
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const login = useLogin("backoffice");
  const sendVerifyEmailOtp = useSendVerifyEmailOtp();
  const { data: publicConfig } = usePublicStoreConfig();
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  // Turnstile tokens are single-use: remount the widget after a failed attempt.
  const [turnstileKey, setTurnstileKey] = useState(0);
  // TurnstileGuard applies to h/login and c/login regardless of scope —
  // staff and customer share the same routes, distinguished only by
  // login_scope in the body. Without this widget, this form could never
  // supply the token that guard requires once Turnstile is enabled,
  // which locked every staff account out, not just abusive traffic.
  const turnstileRequired = !!publicConfig?.turnstile_enabled;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      remember: false,
    },
  });

  const remember = watch("remember");

  // Held separately from the form's root error: this one isn't a
  // credentials problem, and it needs the prompt beside it rather than
  // just a line of red text.
  const [ipBlock, setIpBlock] = useState<BackofficeIpBlock | null>(null);
  const [bypassOpen, setBypassOpen] = useState(false);

  // BackofficeLayout and the OAuth callback both send a refused account
  // back here with ?denied=not_staff. Without this the bounce is silent
  // and reads as a failed login, when the sign-in actually worked — the
  // account simply has no role for this door.
  //
  // In an effect, not during render: setError writes into react-hook-form's
  // own store and notifies subscribers, and a call made while this
  // component is still rendering never reaches formState — the message was
  // set and simply never appeared. The param is dropped afterwards so a
  // refresh doesn't re-assert it.
  const [searchParams, setSearchParams] = useSearchParams();
  const denied = searchParams.get("denied");

  useEffect(() => {
    if (denied !== "not_staff") return;

    setError("root", {
      message:
        "Ce compte n'a pas accès à l'espace administrateur. Connectez-vous avec un compte membre de l'équipe.",
    });
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("denied");
        return next;
      },
      { replace: true },
    );
  }, [denied, setError, setSearchParams]);

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const result = await login.mutateAsync({
        ...values,
        turnstile_token: turnstileToken ?? undefined,
      });

      if (result.meta.is_m2fa_required) {
        navigate("/backoffice/auth/verify-otp");
        return;
      }

      // Login itself doesn't refuse an unverified staff account — the
      // backend hands it back as an action instead of an error, same as
      // the storefront. Without this check it silently landed on the
      // dashboard, verify_email untouched forever.
      if (result.actions.includes("verify_email")) {
        // The account is real and already signed in at this point — a
        // failed send here shouldn't strand them on this page.
        // VerifyOtpBaPage's own "Renvoyer le code" covers a code that
        // never arrived, same reasoning as the storefront's RegisterPage.
        let token: string | undefined;
        try {
          const sent = await sendVerifyEmailOtp.mutateAsync(values.email);
          token = sent.token;
        } catch {
          // Swallowed — see above.
        }

        const params = new URLSearchParams({
          purpose: "confirm-email",
          email: values.email,
        });
        if (token) params.set("token", token);
        navigate(`/backoffice/auth/verify-otp?${params.toString()}`);
        return;
      }

      navigate("/backoffice/overview/dashboard");
    } catch (error) {
      setTurnstileToken(null);
      setTurnstileKey((key) => key + 1);
      const blocked = getBackofficeIpBlock(error);
      setIpBlock(blocked);
      setError("root", { message: getLoginErrorMessage(error) });
    }
  };

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      {/* Mounted here too, not only in BackofficeLayout: a blocked admin
          is refused at the login door and never reaches that layout, so
          without this the keyboard shortcut would do nothing on the one
          page where they actually need it. */}
      {/* Still reachable by the keyboard shortcut, deliberately not
          advertised anywhere on the page: an escape hatch that announces
          itself is an invitation to go looking for the code. */}
      <BackofficeBypassPrompt
        open={bypassOpen}
        onOpenChange={setBypassOpen}
        clientIp={ipBlock?.clientIp ?? null}
        bypassAvailable={ipBlock?.bypassAvailable !== false}
      />
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-[440px] rounded-3xl border border-border-subtle bg-background p-6 shadow-[0_20px_50px_rgba(13,40,83,0.08)] md:p-10 space-y-5"
      >

        <div className="space-y-2">
          <h1 className="text-h3 text-foreground md:text-h2">Espace administrateur</h1>
          <p className="text-body leading-relaxed text-foreground-muted">
            Connectez-vous pour gérer la protection Cho9chmen
          </p>
        </div>

        {errors.root?.message && (
          <div
            className={
              ipBlock
                ? "flex flex-col gap-2.5 rounded-lg border border-warning bg-amber-50 px-3 py-3"
                : "rounded-lg bg-red-50 px-3 py-2.5"
            }
          >
            <span
              className={
                ipBlock
                  ? "text-body-sm text-foreground"
                  : "text-body-sm text-error"
              }
            >
              {errors.root.message}
            </span>

          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="email" required>
            E-mail
          </Label>
          <input
            id="email"
            type="email"
            placeholder="admin@cho9chmen.tech"
            {...register("email")}
            className="h-[52px] w-full rounded-full bg-background-subtle px-4 text-body text-foreground placeholder:text-foreground-secondary outline-none focus:ring-2 focus:ring-primary/50"
          />
          {errors.email && (
            <p className="text-body-sm text-error">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password" required>
            Mot de passe
          </Label>

          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••••"
              {...register("password")}
              className="h-[52px] w-full rounded-full bg-background-subtle px-4 pr-12 text-body text-foreground placeholder:text-foreground-secondary outline-none focus:ring-2 focus:ring-primary/50"
            />

            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword
                  ? "Masquer le mot de passe"
                  : "Afficher le mot de passe"
              }
              aria-pressed={showPassword}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-foreground-muted transition hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff className="h-5 w-5" />
              ) : (
                <Eye className="h-5 w-5" />
              )}
            </button>
          </div>

          {errors.password ? (
            <p className="text-body-sm text-error">{errors.password.message}</p>
          ) : (
            <p className="text-caption text-foreground-muted">
              Minimum 8 caractères
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2">
            <Checkbox
              checked={remember}
              onCheckedChange={(val) => {
                setValue("remember", val === true, {
                  shouldValidate: true,
                  shouldDirty: true,
                });
              }}
            />
            <span className="text-body-sm text-foreground-secondary">
              Se souvenir de moi
            </span>
          </label>

          <Link
            to="/backoffice/auth/forget-password"
            className="whitespace-nowrap text-body-sm font-medium text-accent hover:underline"
          >
            Mot de passe oublié ?
          </Link>
        </div>

        {turnstileRequired && publicConfig?.turnstile_site_key && (
          <TurnstileWidget
            key={turnstileKey}
            siteKey={publicConfig.turnstile_site_key}
            onVerify={setTurnstileToken}
            onExpire={() => setTurnstileToken(null)}
          />
        )}

        <Button
          type="submit"
          disabled={
            isSubmitting ||
            login.isPending ||
            (turnstileRequired && !turnstileToken)
          }
          className="w-full"
        >
          {login.isPending ? "Connexion..." : "Se connecter"}
        </Button>

        {/* scope="backoffice" — distinct from the storefront's own Google
            button (LoginPage, scope="customer"). Sending the right scope
            in the state means the backend's own resolveOAuthRedirect
            lands a staff account straight on the dashboard, instead of
            through /auth/oauth-callback → the customer-only onboarding
            check that a customer-scoped login would otherwise trigger for
            a staff email. */}
        {OAUTH_PROVIDERS.length > 0 && (
          <>
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-caption text-foreground-muted">ou</span>
              <div className="h-px flex-1 bg-border" />
            </div>
            <SocialAuthButtons intent="login" scope="backoffice" />
          </>
        )}

        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span className="text-caption text-emerald-500">
            Authentification à deux facteurs activée
          </span>
        </div>
      </form>
    </div>
  );
}
