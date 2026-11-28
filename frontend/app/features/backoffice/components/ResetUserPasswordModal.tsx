import { useState } from "react";
import { KeyRound } from "lucide-react";
import { Button, Checkbox, IconChip } from "@/components/ui";
import { PillToggle } from "@/components/ui/pill-toggle";
import { PasswordInput } from "@/features/auth/components/PasswordInput";
import {
  PasswordRequirementsChecklist,
  type PasswordPolicy,
} from "@/components/common/PasswordRequirementsChecklist";
import { FormField } from "@/features/backoffice/components/FormField";
import type { ResetUserPasswordPayload } from "@/features/backoffice/types/account-actions";

interface ResetUserPasswordModalProps {
  userName: string;
  userEmail: string;
  onCancel: () => void;
  onConfirm: (payload: ResetUserPasswordPayload) => Promise<void> | void;
  /** Staff and customers are checked against different policies server-
   * side — the caller passes whichever one actually applies to userName
   * (publicConfig.backoffice_password_policy from Members,
   * publicConfig.password_policy from Customers). Omitted (not merely
   * undefined-checked) whenever the caller hasn't loaded it yet. */
  passwordPolicy?: PasswordPolicy;
}

/** Shared by Team & Roles (members) and Clients (customers) — same
 * backend endpoint either way. Mirrors ResetUserPasswordDto exactly —
 * auto-generate has the backend generate + email a temporary password
 * (nothing plaintext ever comes back here), manual sets it immediately and
 * just notifies the account holder. */
export function ResetUserPasswordModal({
  userName,
  userEmail,
  onCancel,
  onConfirm,
  passwordPolicy,
}: ResetUserPasswordModalProps) {
  const [mode, setMode] = useState<"auto" | "manual">("auto");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Checked by default — a password this account holder didn't pick
  // themselves (generated or typed by an admin) is safer to force a
  // change on than to leave standing indefinitely.
  const [forcePasswordChange, setForcePasswordChange] = useState(true);

  const manualError =
    mode === "manual" && password && confirmPassword && password !== confirmPassword
      ? "Les mots de passe ne correspondent pas."
      : undefined;

  const canConfirm =
    mode === "auto"
      ? true
      : password.length >= 8 && password === confirmPassword;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setIsSubmitting(true);
    try {
      await onConfirm(
        mode === "auto"
          ? {
              auto_generate_password: true,
              force_password_change: forcePasswordChange,
            }
          : {
              auto_generate_password: false,
              new_password: password,
              force_password_change: forcePasswordChange,
            },
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full rounded-2xl bg-white p-5 md:p-8">
      <IconChip className="bg-navy-50 text-primary">
        <KeyRound className="size-5" />
      </IconChip>

      <h3 className="mt-4 text-h4 text-foreground">
        Réinitialiser le mot de passe
      </h3>
      <p className="mt-2 text-body-sm text-foreground-muted">
        {userName} devra utiliser ce nouveau mot de passe pour se
        reconnecter. Toutes ses sessions actives seront déconnectées.
      </p>

      <div className="mt-5">
        <PillToggle
          options={[
            { value: "auto", label: "Générer automatiquement" },
            { value: "manual", label: "Définir manuellement" },
          ]}
          value={mode}
          onChange={setMode}
          className="w-full [&>button]:flex-1"
        />
      </div>

      {mode === "auto" ? (
        <p className="mt-4 rounded-xl bg-background-subtle px-4 py-3 text-body-sm text-foreground-secondary">
          Un mot de passe temporaire sera généré et envoyé par e-mail à{" "}
          <span className="font-medium text-foreground">{userEmail}</span>.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          <FormField label="Nouveau mot de passe" required>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Saisissez un nouveau mot de passe"
            />
            {passwordPolicy && (
              <PasswordRequirementsChecklist
                password={password}
                policy={passwordPolicy}
                className="mt-1.5"
              />
            )}
          </FormField>
          <FormField label="Confirmer le mot de passe" required error={manualError}>
            <PasswordInput
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirmez le mot de passe"
            />
          </FormField>
        </div>
      )}

      {/* Applies either way — a generated password is just as much
          "not chosen by the account holder" as one the admin typed in. */}
      <label className="mt-4 flex cursor-pointer items-start gap-3">
        <Checkbox
          checked={forcePasswordChange}
          onCheckedChange={(checked) => setForcePasswordChange(checked === true)}
          className="mt-0.5"
        />
        <span className="text-body-sm text-foreground">
          Forcer le changement de ce mot de passe à la prochaine connexion
        </span>
      </label>

      <div className="mt-6 flex flex-col-reverse gap-2.5 md:flex-row md:items-center md:justify-end md:gap-3 [&>*]:w-full md:[&>*]:w-auto">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
        <Button
          type="button"
          variant="primary"
          disabled={!canConfirm || isSubmitting}
          onClick={handleConfirm}
        >
          {isSubmitting ? "Réinitialisation..." : "Réinitialiser"}
        </Button>
      </div>
    </div>
  );
}
