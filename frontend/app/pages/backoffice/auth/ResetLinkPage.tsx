import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import { Button } from "@/components/ui";
import { useForgotPassword, useResendCooldown } from "@/features/auth/hooks";
import {
  formatCooldownMessage,
  formatCooldownTime,
  getCooldownInfo,
} from "@/features/auth/api";

export const handle = { pageKey: "reset-link-sent" };

function maskEmail(email: string | null) {
  if (!email) return "n•••@exemple.com";

  const [name, domain] = email.split("@");
  if (!name || !domain) return email;

  return `${name.slice(0, 1)}•••@${domain}`;
}

export default function ResetLinkPage() {
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email");
  const purpose = searchParams.get("purpose") ?? "reset-password";
  const forgotPassword = useForgotPassword();
  const cooldown = useResendCooldown();
  const [resendError, setResendError] = useState("");

  const handleResend = async () => {
    if (!email || cooldown.isCoolingDown) return;

    setResendError("");
    try {
      const result = await forgotPassword.mutateAsync(email);
      if (result.cooldown_seconds) cooldown.start(result.cooldown_seconds);
    } catch (error) {
      const info = getCooldownInfo(error);
      if (info?.retryAfterSeconds) cooldown.start(info.retryAfterSeconds);
      setResendError(
        info
          ? formatCooldownMessage(info)
          : "Impossible de renvoyer l'e-mail pour le moment.",
      );
    }
  };

  const title =
    purpose === "confirm-email"
      ? "Confirmez votre e-mail"
      : "Vérifiez votre boîte mail";

  const description =
    purpose === "confirm-email"
      ? `Un e-mail de confirmation a été envoyé à ${maskEmail(email)}. Cliquez sur le lien pour activer votre accès administrateur.`
      : `Nous avons envoyé un lien de réinitialisation à ${maskEmail(email)}. Pensez à vérifier vos spams.`;

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-[440px] space-y-5 rounded-3xl border border-border-subtle bg-background p-6 shadow-[0_20px_50px_rgba(13,40,83,0.08)] md:p-10">
        <div className="space-y-2 text-center">
          <h1 className="text-h3 text-foreground md:text-h2">{title}</h1>
          <p className="text-body leading-relaxed text-foreground-muted">
            {description}
          </p>
        </div>

        <Button
          type="button"
          className="w-full"
          disabled={
            !email ||
            purpose !== "reset-password" ||
            forgotPassword.isPending ||
            cooldown.isCoolingDown
          }
          onClick={handleResend}
        >
          {forgotPassword.isPending ? "Envoi..." : "Renvoyer l'e-mail"}
        </Button>

        {cooldown.isCoolingDown && (
          <p className="text-center text-body-sm text-foreground-muted">
            Vous pourrez renvoyer un e-mail dans{" "}
            {formatCooldownTime(cooldown.secondsLeft)}
          </p>
        )}

        {resendError && (
          <p className="text-center text-body-sm text-error">{resendError}</p>
        )}

        <Link
          to="/backoffice/auth/login"
          className="inline-flex w-full items-center justify-center text-body-sm font-medium text-primary hover:underline"
        >
          Retour à la connexion
        </Link>
      </div>
    </div>
  );
}
