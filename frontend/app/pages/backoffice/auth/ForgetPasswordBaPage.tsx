import { useNavigate, Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button, Label } from "@/components/ui";
import { useForgotPasswordOtp } from "@/features/auth/hooks";
import { isUserNotFoundError } from "@/features/auth/api";

const forgetPasswordSchema = z.object({
  email: z.email("Veuillez saisir un e-mail valide."),
});

type ForgetPasswordFormValues = z.infer<typeof forgetPasswordSchema>;

/** OTP over link — a 6-digit code beats a magic link here too, same
 * reasoning as the storefront's own ForgetPasswordPage. Sends the code
 * right from this form (so "no account with that e-mail" surfaces here,
 * not on the code-entry page) and hands the resulting token forward to
 * VerifyOtpBaPage. */
export default function ForgetPasswordBaPage() {
  const navigate = useNavigate();
  const forgotPasswordOtp = useForgotPasswordOtp();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgetPasswordFormValues>({
    resolver: zodResolver(forgetPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = async (values: ForgetPasswordFormValues) => {
    try {
      const result = await forgotPasswordOtp.mutateAsync(values.email);
      const params = new URLSearchParams({
        purpose: "reset-password",
        email: values.email,
        token: result.token,
      });
      navigate(`/backoffice/auth/verify-otp?${params.toString()}`);
    } catch (error) {
      if (isUserNotFoundError(error)) {
        setError("root", {
          message: "Aucun compte n'est associé à cette adresse e-mail.",
        });
        return;
      }

      setError("root", {
        message: "Une erreur est survenue. Veuillez réessayer.",
      });
    }
  };

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-[440px] rounded-3xl border border-border-subtle bg-background p-6 shadow-[0_20px_50px_rgba(13,40,83,0.08)] md:p-10 space-y-5"
      >

        <div className="space-y-2">
          <h1 className="text-h3 text-foreground md:text-h2 whitespace-normal sm:whitespace-nowrap">
            Mot de passe oublié ?
          </h1>
          <p className="text-body leading-relaxed text-foreground-muted">
            Saisissez votre e-mail, nous vous enverrons un code de
            vérification.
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

        <Button
          type="submit"
          disabled={isSubmitting || forgotPasswordOtp.isPending}
          className="w-full"
        >
          {forgotPasswordOtp.isPending ? "Envoi..." : "Envoyer le code"}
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
