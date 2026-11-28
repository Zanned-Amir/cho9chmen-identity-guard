import { useState } from "react";
import { UserX } from "lucide-react";
import { Button, IconChip, Input, Label, Select } from "@/components/ui";
import { PillToggle } from "@/components/ui/pill-toggle";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/features/backoffice/components/FormField";
import type { SuspendUserPayload } from "@/features/backoffice/types/account-actions";

// The backend only stores a single free-text `reason` column (no reason
// code), so picking one of these still sends plain text — this is purely
// a UX shortcut over typing it out, not a new enum on the backend. "other"
// reveals a text field below instead of sending the literal word "Autre".
const SUSPENSION_REASONS = [
  { value: "inappropriate_behavior", label: "Comportement inapproprié" },
  { value: "fraud_suspected", label: "Fraude suspectée" },
  { value: "terms_violation", label: "Violation des conditions d'utilisation" },
  { value: "payment_dispute", label: "Litige ou paiement frauduleux" },
  { value: "suspicious_activity", label: "Activité suspecte" },
  { value: "customer_request", label: "Demande du client" },
  { value: "other", label: "Autre" },
] as const;

interface SuspendUserModalProps {
  userName: string;
  /** Completes "Ce compte ne pourra plus se connecter ___ jusqu'à
   * réactivation." — "au backoffice" for a member, "à son compte" (or
   * similar) for a customer. */
  accessLabel?: string;
  onCancel: () => void;
  onConfirm: (payload: SuspendUserPayload) => Promise<void> | void;
}

/** Shared by Team & Roles (members) and Clients (customers) — same
 * backend endpoint either way. Mirrors SuspendUserDto — a definitive
 * suspension leaves suspension_ends_at null, a temporary one requires a
 * date. */
export function SuspendUserModal({
  userName,
  accessLabel = "à son compte",
  onCancel,
  onConfirm,
}: SuspendUserModalProps) {
  const [duration, setDuration] = useState<"permanent" | "temporary">("permanent");
  const [endsAt, setEndsAt] = useState("");
  const [reasonOption, setReasonOption] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isOther = reasonOption === "other";
  const resolvedReason = isOther
    ? customReason.trim()
    : (SUSPENSION_REASONS.find((r) => r.value === reasonOption)?.label ?? "");

  const canConfirm =
    resolvedReason.length > 0 && (duration === "permanent" || Boolean(endsAt));

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setIsSubmitting(true);
    try {
      await onConfirm({
        reason: resolvedReason,
        is_permanent: duration === "permanent",
        suspension_ends_at:
          duration === "temporary" ? new Date(endsAt).toISOString() : null,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full rounded-2xl bg-white p-5 md:p-8">
      <IconChip className="bg-amber-50 text-warning">
        <UserX className="size-5" />
      </IconChip>

      <h3 className="mt-4 text-h4 text-foreground">
        Suspendre « {userName} » ?
      </h3>
      <p className="mt-2 text-body-sm text-foreground-muted">
        Ce compte ne pourra plus se connecter {accessLabel} jusqu'à
        réactivation. Ses sessions actives seront immédiatement déconnectées.
      </p>

      <div className="mt-5 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label>Durée</Label>
          <PillToggle
            options={[
              { value: "permanent", label: "Indéfinie" },
              { value: "temporary", label: "Jusqu'à une date" },
            ]}
            value={duration}
            onChange={setDuration}
            className="w-full [&>button]:flex-1"
          />
        </div>

        {duration === "temporary" && (
          <FormField label="Réactivation prévue le" required>
            <Input
              type="date"
              min={new Date().toISOString().slice(0, 10)}
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
            />
          </FormField>
        )}

        <FormField label="Motif" required helperText="Visible dans le journal d'activité.">
          <Select value={reasonOption} onChange={setReasonOption}>
            <option value="" disabled>
              Choisir un motif…
            </option>
            {SUSPENSION_REASONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </FormField>

        {isOther && (
          <FormField label="Précisez le motif" required>
            <Textarea
              rows={3}
              placeholder="ex : Comportement inapproprié signalé le..."
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
            />
          </FormField>
        )}
      </div>

      <div className="mt-6 flex flex-col-reverse gap-2.5 md:flex-row md:items-center md:justify-end md:gap-3 [&>*]:w-full md:[&>*]:w-auto">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
        <Button
          type="button"
          variant="danger"
          disabled={!canConfirm || isSubmitting}
          onClick={handleConfirm}
        >
          {isSubmitting ? "Suspension..." : "Suspendre"}
        </Button>
      </div>
    </div>
  );
}
