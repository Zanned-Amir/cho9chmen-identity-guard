import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { apiErrorMessage } from "@/lib/api-error";

import { Button, Label } from "@/components/ui";
import { PasswordRequirementsChecklist } from "@/components/common/PasswordRequirementsChecklist";
import { useResetPassword, useResetPasswordOtp } from "@/features/auth/hooks";
import { usePublicStoreConfig } from "@/features/config/hooks";

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Le mot de passe doit contenir au moins 8 caractères."),
    confirmPassword: z
      .string()
      .min(8, "Le mot de passe doit contenir au moins 8 caractères."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Les mots de passe ne correspondent pas.",
    path: ["confirmPassword"],
  });

type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export default function ResetPasswordBaPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  // Set by VerifyOtpBaPage when the reset-password flow went through the
  // OTP entry page instead of a magic link — same split as the
  // storefront's own ResetPasswordPage.
  const otpCode = searchParams.get("otp_code");
  const isOtpMode = searchParams.get("mode") === "otp";
  const resetPassword = useResetPassword();
  const resetPasswordOtp = useResetPasswordOtp();
  const { data: publicConfig } = usePublicStoreConfig();

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    if (isOtpMode ? !token || !otpCode : !token) {
      setError("root", {
        message: isOtpMode
          ? "Le code a expiré. Recommencez depuis « Mot de passe oublié »."
          : "Le lien est invalide ou incomplet.",
      });
      return;
    }

    try {
      if (isOtpMode) {
        await resetPasswordOtp.mutateAsync({
          token: token as string,
          otp_code: otpCode as string,
          new_password: values.password,
        });
      } else {
        await resetPassword.mutateAsync({
          token: token as string,
          new_password: values.password,
        });
      }
      toast.success("Mot de passe réinitialisé. Connectez-vous.");
      navigate("/backoffice/auth/login");
    } catch (error) {
      // The error was being discarded entirely, so a refusal the API had
      // already explained — reusing the current password, an expired link —
      // reached the user as "une erreur est survenue".
      setError("root", {
        message:
          apiErrorMessage(error) ??
          "Une erreur est survenue. Veuillez réessayer.",
      });
    }
  };

  const isPending = resetPassword.isPending || resetPasswordOtp.isPending;

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-[440px] rounded-3xl border border-border-subtle bg-background p-6 shadow-[0_20px_50px_rgba(13,40,83,0.08)] md:p-10 space-y-5"
      >

        <div className="space-y-2">
          <h1 className="text-h3 text-foreground md:text-h2">Nouveau mot de passe</h1>
          <p className="text-body leading-relaxed text-foreground-muted">
            Choisissez un mot de passe sécurisé.
          </p>
        </div>

        {errors.root?.message && (
          <div className="rounded-lg bg-red-50 px-3 py-2.5">
            <span className="text-body-sm text-error">
              {errors.root.message}
            </span>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="password" required>
            Nouveau mot de passe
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

          {errors.password && (
            <p className="text-body-sm text-error">{errors.password.message}</p>
          )}
          {publicConfig?.backoffice_password_policy && (
            <PasswordRequirementsChecklist
              password={watch("password") || ""}
              policy={publicConfig.backoffice_password_policy}
            />
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirm-password" required>
            Confirmer le mot de passe
          </Label>

          <div className="relative">
            <input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              placeholder="••••••••••"
              {...register("confirmPassword")}
              className="h-[52px] w-full rounded-full bg-background-subtle px-4 pr-12 text-body text-foreground placeholder:text-foreground-secondary outline-none focus:ring-2 focus:ring-primary/50"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={
                showConfirmPassword
                  ? "Masquer la confirmation du mot de passe"
                  : "Afficher la confirmation du mot de passe"
              }
              aria-pressed={showConfirmPassword}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-foreground-muted transition hover:text-foreground"
            >
              {showConfirmPassword ? (
                <EyeOff className="h-5 w-5" />
              ) : (
                <Eye className="h-5 w-5" />
              )}
            </button>
          </div>

          {errors.confirmPassword ? (
            <p className="text-body-sm text-error">
              {errors.confirmPassword.message}
            </p>
          ) : (
            <p className="text-caption text-foreground-muted">
              Saisissez à nouveau le mot de passe
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={isSubmitting || isPending}
          className="w-full"
        >
          {isPending ? "Réinitialisation..." : "Réinitialiser le mot de passe"}
        </Button>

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
