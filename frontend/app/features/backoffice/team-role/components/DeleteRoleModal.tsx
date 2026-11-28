import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, Select } from "@/components/ui";
import { IconChip } from "@/components/ui";
import type { Role } from "../api";

interface DeleteRoleModalProps {
  role: Role;
  otherRoles: Role[];
  onCancel: () => void;
  onConfirm: (replacementRoleId?: number) => Promise<void> | void;
}

export function DeleteRoleModal({
  role,
  otherRoles,
  onCancel,
  onConfirm,
}: DeleteRoleModalProps) {
  const memberCount = role.member_count ?? 0;
  // No members to reassign — the role can be deleted directly, no
  // replacement needed (see UsersService.deleteRole).
  const needsReplacement = memberCount > 0;

  const [replacementId, setReplacementId] = useState(
    otherRoles[0] ? String(otherRoles[0].id) : "",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canConfirm = needsReplacement ? Boolean(replacementId) : true;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setIsSubmitting(true);
    try {
      await onConfirm(needsReplacement ? Number(replacementId) : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full rounded-2xl bg-white p-5 md:p-8">
      <IconChip className="bg-red-50 text-red-500">
        <Trash2 className="size-5" />
      </IconChip>

      <h3 className="mt-4 text-h4 text-foreground">
        Supprimer le rôle « {role.label ?? role.name} » ?
      </h3>
      <p className="mt-2 text-body-sm text-foreground-muted">
        {memberCount > 0
          ? `${memberCount} membre${memberCount > 1 ? "s" : ""} possède${memberCount > 1 ? "nt" : ""} ce rôle. Réattribuez-les avant la suppression.`
          : "Aucun membre n'est actuellement assigné à ce rôle."}
      </p>

      {needsReplacement && otherRoles.length === 0 ? (
        <p className="mt-4 text-body-sm text-error">
          Aucun autre rôle disponible pour la réaffectation, créez d'abord un
          rôle de remplacement.
        </p>
      ) : needsReplacement ? (
        <div className="mt-4 flex flex-col gap-1.5">
          <label className="text-label text-foreground-secondary">
            Réattribuer les membres à
          </label>
          <Select
            value={replacementId}
            onChange={setReplacementId}
          >
            {otherRoles.map((r) => (
              <option key={r.id} value={String(r.id)}>
                {r.label ?? r.name}
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      <div className="mt-6 flex items-center justify-center gap-3">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
        <Button
          type="button"
          variant="danger"
          disabled={!canConfirm || isSubmitting}
          onClick={handleConfirm}
        >
          {isSubmitting ? "Suppression..." : "Supprimer"}
        </Button>
      </div>
    </div>
  );
}
