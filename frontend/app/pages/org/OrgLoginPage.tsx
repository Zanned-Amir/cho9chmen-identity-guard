import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, Link } from "react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { TurnstileWidget } from "@/components/common/TurnstileWidget";
import { Button, Input } from "@/components/ui";
import { PasswordInput } from "@/features/auth/components/PasswordInput";
import { useLogin } from "@/features/auth/hooks";
import { usePublicStoreConfig } from "@/features/config/hooks";
import { FormField } from "@/features/backoffice/components/FormField";
import { apiErrorMessage } from "@/lib/api-error";

const loginSchema = z.object({
  email: z.email("Adresse e-mail invalide."),
  password: z.string().min(1, "Le mot de passe est requis."),
});

type LoginValues = z.infer<typeof loginSchema>;

/** Company admins sign in with a regular (customer-scope) account that belongs to an organization. */
export default function OrgLoginPage() {
  const navigate = useNavigate();
  const login = useLogin("customer");
  const { data: publicConfig } = usePublicStoreConfig();
  // The customer login route is behind TurnstileGuard too; a token is single-use, so a failed try remounts the widget.
  const turnstileRequired = !!publicConfig?.turnstile_enabled && !!publicConfig?.turnstile_site_key;
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileKey, setTurnstileKey] = useState(0);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = (values: LoginValues) =>
    login.mutate(
      { ...values, turnstile_token: turnstileToken ?? undefined },
      {
        onSuccess: () => navigate("/org/select"),
        onError: () => {
          setTurnstileToken(null);
          setTurnstileKey((key) => key + 1);
        },
      },
    );

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="w-full max-w-[440px] space-y-5 rounded-3xl border border-border-subtle bg-background p-6 shadow-[0_20px_50px_rgba(13,40,83,0.08)] md:p-10"
    >
      <div className="space-y-2">
        <h1 className="text-h3 text-foreground">Console entreprise</h1>
        <p className="text-body text-foreground-secondary">
          Protégez les identifiants de vos employés contre les fausses pages de connexion.
        </p>
      </div>

      {login.isError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-body-sm text-error">
          {apiErrorMessage(login.error) ?? "Connexion impossible. Vérifiez vos identifiants."}
        </p>
      )}

      <FormField label="E-mail" error={errors.email?.message}>
        <Input type="email" autoComplete="email" {...register("email")} error={!!errors.email} />
      </FormField>
      <FormField label="Mot de passe" error={errors.password?.message}>
        <PasswordInput autoComplete="current-password" {...register("password")} />
      </FormField>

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
        className="w-full"
        disabled={login.isPending || (turnstileRequired && !turnstileToken)}
      >
        Se connecter
      </Button>

      <p className="text-center text-body-sm text-foreground-secondary">
        Pas encore de compte entreprise ?{" "}
        <Link to="/entreprises/demande" className="text-accent-text underline-offset-4 hover:underline">
          Demander un accès
        </Link>
      </p>
    </form>
  );
}
