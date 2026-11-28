import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button, IconChip, Input, PhoneInput } from "@/components/ui";
import { Toggle } from "@/components/ui/toggle";
import { FormField } from "@/features/backoffice/components/FormField";

export interface EditUserInfoPayload {
  full_name?: string;
  phone_number?: string;
  is_verified?: boolean;
  is_m2fa_enabled?: boolean;
}

interface EditUserModalProps {
  fullName: string;
  phoneNumber: string | null;
  isVerified: boolean;
  /** Omit for a customer — M2FA is a backoffice-only concept, Customer
   * carries no such field, and the toggle stays out of the payload built
   * here rather than being sent as `false` for an account that never had
   * it in the first place. */
  isM2faEnabled?: boolean;
  onCancel: () => void;
  onConfirm: (payload: EditUserInfoPayload) => Promise<void> | void;
}

/** Shared by Team & Roles (members) and Clients (customers) — same
 * backend endpoint either way (PATCH /users/:id), same reasoning
 * SuspendUserModal/ResetUserPasswordModal already share it. Sends
 * exactly what UpdateUserDto accepts and nothing it doesn't: no e-mail
 * field (no admin-facing endpoint changes another account's address —
 * that's a self-service flow, Auth's own send-change-email/confirm
 * pair), no role picker (set at invite time, no reassignment endpoint
 * exists yet), no status dropdown (Suspendre/Réactiver already own that
 * transition, with their own reason/duration fields this form would
 * otherwise bypass). */
export function EditUserModal({
  fullName,
  phoneNumber,
  isVerified,
  isM2faEnabled,
  onCancel,
  onConfirm,
}: EditUserModalProps) {
  const [name, setName] = useState(fullName);
  const [phone, setPhone] = useState(phoneNumber ?? "");
  const [verified, setVerified] = useState(isVerified);
  const [m2faEnabled, setM2faEnabled] = useState(isM2faEnabled ?? false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nameError = name.trim().length === 0 ? "Le nom est requis." : undefined;
  const canConfirm = !nameError;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setIsSubmitting(true);
    try {
      await onConfirm({
        full_name: name.trim(),
        phone_number: phone || undefined,
        is_verified: verified,
        ...(isM2faEnabled !== undefined && { is_m2fa_enabled: m2faEnabled }),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full rounded-2xl bg-white p-5 md:p-8">
      <IconChip className="bg-navy-50 text-primary">
        <Pencil className="size-5" />
      </IconChip>

      <h3 className="mt-4 text-h4 text-foreground">
        Modifier les informations
      </h3>
      <p className="mt-2 text-body-sm text-foreground-muted">
        L'adresse e-mail ne peut pas être changée depuis cette fiche.
      </p>

      <div className="mt-5 flex flex-col gap-4">
        <FormField label="Nom complet" required error={nameError}>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex : Yasmine Khelifi"
          />
        </FormField>

        <FormField label="Téléphone" helperText="Optionnel">
          <PhoneInput value={phone} onChange={setPhone} />
        </FormField>

        <div className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
          <div>
            <p className="text-body-sm font-medium text-foreground">
              Compte vérifié
            </p>
            <p className="text-caption text-foreground-muted">
              Marque ce compte comme déjà vérifié, sans passer par la
              confirmation d'e-mail.
            </p>
          </div>
          <Toggle pressed={verified} onPressedChange={setVerified} />
        </div>

        {isM2faEnabled !== undefined && (
          <div className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
            <div>
              <p className="text-body-sm font-medium text-foreground">
                Double authentification
              </p>
              <p className="text-caption text-foreground-muted">
                Exige un code de vérification à chaque connexion.
              </p>
            </div>
            <Toggle pressed={m2faEnabled} onPressedChange={setM2faEnabled} />
          </div>
        )}
      </div>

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
          {isSubmitting ? "Enregistrement..." : "Enregistrer"}
        </Button>
      </div>
    </div>
  );
}
