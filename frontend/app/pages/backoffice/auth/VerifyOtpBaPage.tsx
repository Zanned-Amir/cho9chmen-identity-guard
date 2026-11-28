import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui";
import {
  useConfirmEmailOtp,
  useForgotPasswordOtp,
  useM2faOtp,
  useResendCooldown,
  useSendVerifyEmailOtp,
} from "@/features/auth/hooks";
import {
  getCooldownInfo,
  formatCooldownMessage,
  formatCooldownTime,
} from "@/features/auth/api";

const OTP_LENGTH = 6;
// Only a fallback for the rare case a success response comes back with no
// cooldown_seconds — the real wait always comes from the backend now.
const FALLBACK_RESEND_DELAY = 30;

const verifyOtpSchema = z.object({
  otp: z
    .string()
    .length(OTP_LENGTH, "Le code doit contenir 6 chiffres.")
    .regex(/^\d+$/, "Le code doit contenir uniquement des chiffres."),
});

type VerifyOtpFormValues = z.infer<typeof verifyOtpSchema>;

/**
 * Two purposes share this page: m2fa (post-login, the original use) and
 * reset-password (ForgetPasswordBaPage now sends the code and hands its
 * token forward in the URL, same split as the storefront's own
 * VerifyOtpPage — see that file's own doc comment for why m2fa auto-sends
 * on mount here while reset-password doesn't).
 */
export default function VerifyOtpBaPage() {
  const [searchParams] = useSearchParams();
  const purpose = searchParams.get("purpose") ?? "m2fa";
  const email = searchParams.get("email");

  const cooldown = useResendCooldown();
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const hasSentRef = useRef(false);
  const navigate = useNavigate();
  const { send, verify, token: m2faToken } = useM2faOtp();
  const [otpToken, setOtpToken] = useState(searchParams.get("token"));
  const forgotPasswordOtp = useForgotPasswordOtp();
  const sendVerifyEmailOtp = useSendVerifyEmailOtp();
  const confirmEmailOtp = useConfirmEmailOtp();

  const token = purpose === "m2fa" ? m2faToken : otpToken;
  const isResending =
    send.isPending || forgotPasswordOtp.isPending || sendVerifyEmailOtp.isPending;

  useEffect(() => {
    if (purpose !== "m2fa") return;
    // If a still-valid token already survived from an earlier mount (page
    // reload, back/forward nav), reuse it instead of firing another send —
    // otherwise a remount would resend on every mount and, once that lands
    // inside the backend's cooldown window, fail with 429 while the user is
    // still holding a perfectly valid, unexpired code from the first email.
    if (m2faToken) return;

    // Belt-and-suspenders against this exact effect body somehow running
    // twice for one mount (observed as two send-m2fa-otp requests firing
    // back to back) — a plain useEffect([]) should only run once, but this
    // ref makes the "send at most once" guarantee independent of that.
    if (hasSentRef.current) return;
    hasSentRef.current = true;

    send.mutate(undefined, {
      onSuccess: (result) => {
        cooldown.start(result.cooldown_seconds ?? FALLBACK_RESEND_DELAY);
      },
      onError: (error) => {
        const info = getCooldownInfo(error);
        if (info?.retryAfterSeconds) {
          cooldown.start(info.retryAfterSeconds);
        }
      },
    });
    // Only ever fire once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const {
    watch,
    setValue,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<VerifyOtpFormValues>({
    resolver: zodResolver(verifyOtpSchema),
    defaultValues: {
      otp: "",
    },
  });

  const otp = watch("otp") ?? "";

  const handleChange = (index: number, value: string) => {
    if (!/^\d?$/.test(value)) return;

    const chars = otp.padEnd(OTP_LENGTH, " ").split("");
    chars[index] = value || " ";
    const next = chars.join("").replace(/\s+$/g, "");

    setValue("otp", next, { shouldValidate: true, shouldDirty: true });

    if (value && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace") {
      if (otp[index]) {
        const chars = otp.padEnd(OTP_LENGTH, " ").split("");
        chars[index] = " ";
        const next = chars.join("").replace(/\s+$/g, "");
        setValue("otp", next, { shouldValidate: true, shouldDirty: true });
        return;
      }

      if (index > 0) {
        inputRefs.current[index - 1]?.focus();
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);

    setValue("otp", pasted, { shouldValidate: true, shouldDirty: true });

    const targetIndex =
      pasted.length >= OTP_LENGTH ? OTP_LENGTH - 1 : pasted.length;
    inputRefs.current[targetIndex]?.focus();
  };

  const onSubmit = async (values: VerifyOtpFormValues) => {
    if (!token) {
      setError("root", {
        message:
          "Aucun code actif. Cliquez sur \"Renvoyer le code\" pour en recevoir un nouveau.",
      });
      return;
    }

    try {
      if (purpose === "m2fa") {
        await verify.mutateAsync({ otp_code: values.otp, token });
        navigate("/backoffice/overview/dashboard");
        return;
      }

      if (purpose === "confirm-email") {
        await confirmEmailOtp.mutateAsync({ token, otp_code: values.otp });
        toast.success("E-mail vérifié");
        navigate("/backoffice/overview/dashboard");
        return;
      }

      // reset-password — the code itself is only checked when the new
      // password is actually set, on ResetPasswordBaPage; carrying it
      // there rather than verifying twice, same as the storefront.
      navigate(
        `/backoffice/auth/reset-password?mode=otp&token=${encodeURIComponent(token)}&otp_code=${encodeURIComponent(values.otp)}`,
      );
    } catch {
      setError("root", {
        message: "Code invalide. Veuillez réessayer.",
      });
    }
  };

  const handleResend = () => {
    if (cooldown.isCoolingDown) return;

    if (purpose === "m2fa") {
      send.mutate(undefined, {
        onSuccess: (result) => {
          cooldown.start(result.cooldown_seconds ?? FALLBACK_RESEND_DELAY);
          toast.success("Code renvoyé");
        },
        onError: (error) => {
          const info = getCooldownInfo(error);
          if (info) {
            cooldown.start(info.retryAfterSeconds ?? FALLBACK_RESEND_DELAY);
            setError("root", { message: formatCooldownMessage(info) });
          }
        },
      });
      return;
    }

    if (!email) return;
    const resend =
      purpose === "confirm-email" ? sendVerifyEmailOtp : forgotPasswordOtp;

    resend.mutate(email, {
      onSuccess: (result) => {
        setOtpToken(result.token);
        cooldown.start(result.cooldown_seconds ?? FALLBACK_RESEND_DELAY);
        toast.success("Code renvoyé");
      },
      onError: (error) => {
        const info = getCooldownInfo(error);
        if (info) {
          cooldown.start(info.retryAfterSeconds ?? FALLBACK_RESEND_DELAY);
          setError("root", { message: formatCooldownMessage(info) });
        }
      },
    });
  };

  const title =
    purpose === "m2fa" ? "Vérification en deux étapes" : "Code de vérification";
  const description =
    purpose === "m2fa"
      ? "Saisissez le code à 6 chiffres envoyé sur votre application d'authentification."
      : "Saisissez le code à 6 chiffres que nous venons d'envoyer par e-mail.";

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-[440px] rounded-3xl border border-border-subtle bg-background p-6 shadow-[0_20px_50px_rgba(13,40,83,0.08)] md:p-10 space-y-5"
      >

        <div className="space-y-2">
          <h1 className="text-h3 text-foreground md:text-h2">{title}</h1>
          <p className="text-body leading-relaxed text-foreground-muted">
            {description}
          </p>
        </div>

        {errors.root?.message && (
          <div className="rounded-lg bg-red-50 px-3 py-2.5">
            <span className="text-body-sm text-error">
              {errors.root.message}
            </span>
          </div>
        )}

        <div className="flex justify-center gap-2" onPaste={handlePaste}>
          {Array.from({ length: OTP_LENGTH }).map((_, i) => (
            <input
              key={i}
              ref={(el) => {
                inputRefs.current[i] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={1}
              value={otp[i] ?? ""}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className="h-14 w-12 rounded-lg border border-primary bg-background text-center text-h4 text-foreground outline-none focus:ring-2 focus:ring-primary/50"
            />
          ))}
        </div>

        {errors.otp && (
          <p className="text-center text-body-sm text-error">
            {errors.otp.message}
          </p>
        )}

        <Button
          type="submit"
          disabled={
            isSubmitting ||
            verify.isPending ||
            confirmEmailOtp.isPending ||
            otp.length < OTP_LENGTH
          }
          className="w-full"
        >
          {verify.isPending || confirmEmailOtp.isPending
            ? "Vérification..."
            : "Vérifier"}
        </Button>

        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown.isCoolingDown || isResending}
          className="w-full text-center text-body-sm text-foreground-secondary disabled:cursor-default"
        >
          Renvoyer le code
        </button>

        {cooldown.isCoolingDown && (
          <p className="text-center text-body-sm text-foreground-muted">
            Disponible dans {formatCooldownTime(cooldown.secondsLeft)}
          </p>
        )}

        <Link
          to="/backoffice/auth/login"
          className="inline-flex w-full items-center justify-center gap-2 text-body-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Retour à la connexion</span>
        </Link>
      </form>
    </div>
  );
}
