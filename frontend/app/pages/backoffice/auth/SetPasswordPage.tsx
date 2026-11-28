import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button, Label } from "@/components/ui";
import { PasswordRequirementsChecklist } from "@/components/common/PasswordRequirementsChecklist";
import { useAcceptInvitation } from "@/features/auth/hooks";
import { usePublicStoreConfig } from "@/features/config/hooks";

const setPasswordSchema = z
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

type SetPasswordFormValues = z.infer<typeof setPasswordSchema>;
type PasswordScenario = "invitation" | "forced-reset";

export default function SetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const acceptInvitation = useAcceptInvitation();
  const { data: publicConfig } = usePublicStoreConfig();

  const token = searchParams.get("token");
  const rawScenario = searchParams.get("scenario");

  const scenario: PasswordScenario =
    rawScenario === "invitation" ? "invitation" : "forced-reset";

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SetPasswordFormValues>({
    resolver: zodResolver(setPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  const pageContent = useMemo(() => {
    if (scenario === "invitation") {
      return {
        title: "Créez votre mot de passe",
        description:
          "Votre compte a été créé par un administrateur. Définissez votre mot de passe pour activer votre accès.",
        submitLabel: "Créer le mot de passe",
        submittingLabel: "Création...",
      };
    }

    return {
      title: "Changez votre mot de passe",
      description:
        "Pour continuer, vous devez définir un nouveau mot de passe. Cela peut être demandé pour des raisons de sécurité.",
      submitLabel: "Mettre à jour le mot de passe",
      submittingLabel: "Mise à jour...",
    };
  }, [scenario]);

  const onSubmit = async (values: SetPasswordFormValues) => {
    if (!token) {
      setError("root", {
        message: "Le lien est invalide ou incomplet.",
      });
      return;
    }

    // "forced-reset" has no confirmed public backend endpoint yet — the
    // backend's POST /auth/force-change-password requires an authenticated
    // admin acting on someone else's account, not the anonymous
    // token-holder this page serves, and nothing currently generates a
    // `scenario=forced-reset` link to reach this branch. "invitation" is
    // fully wired below (see backend POST /auth/accept-invitation).
    if (scenario !== "invitation") {
      setError("root", {
        message: "Ce type de lien n'est pas encore pris en charge.",
      });
      return;
    }

    try {
      await acceptInvitation.mutateAsync({
        token,
        new_password: values.password,
      });
      toast.success("Mot de passe défini, vous pouvez vous connecter.");
      navigate("/backoffice/auth/login");
    } catch (error) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message ??
        "Le lien est invalide, expiré, ou une erreur est survenue. Veuillez réessayer.";
      setError("root", { message });
    }
  };

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-[440px] space-y-5 rounded-3xl border border-border-subtle bg-background p-6 shadow-[0_20px_50px_rgba(13,40,83,0.08)] md:p-10"
      >

        <div className="space-y-2">
          <h1 className="text-h3 text-foreground md:text-h2">{pageContent.title}</h1>
          <p className="text-body leading-relaxed text-foreground-muted">
            {pageContent.description}
          </p>
        </div>

        {!token && (
          <div className="rounded-lg bg-red-50 px-3 py-2.5">
            <span className="text-body-sm text-error">
              Le lien est invalide ou incomplet.
            </span>
          </div>
        )}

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

          {errors.password ? (
            <p className="text-body-sm text-error">{errors.password.message}</p>
          ) : (
            <p className="text-caption text-foreground-muted">
              Utilisez au moins 8 caractères.
            </p>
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
              Saisissez à nouveau le mot de passe.
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={isSubmitting || !token}
          className="w-full"
        >
          {isSubmitting ? pageContent.submittingLabel : pageContent.submitLabel}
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
