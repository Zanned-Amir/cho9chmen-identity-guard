import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button, IconChip, Select } from "@/components/ui";
import { FormField } from "@/features/backoffice/components/FormField";
import { useRoles } from "@/features/backoffice/team-role/hooks";
import type { Role } from "@/features/backoffice/team-role/api";

interface ChangeMemberRoleModalProps {
  userName: string;
  currentRoleId?: number;
  onCancel: () => void;
  onConfirm: (roleId: number) => Promise<void> | void;
}

/** Admin/super_admin only (users:assign_role) — see MemberDetails' own
 * `canAssignRole` gate. Single-role picker: the backend accepts an array
 * (`role_ids`) for future multi-role support, but every member today has
 * exactly one, so this only ever sends one back. */
export function ChangeMemberRoleModal({
  userName,
  currentRoleId,
  onCancel,
  onConfirm,
}: ChangeMemberRoleModalProps) {
  // limit: 100 — the role list is a small, fixed set of seeded roles, not
  // paginated content; same assumption RolesPage's own picker makes.
  const { data: rolesPage, isLoading } = useRoles({ limit: 100 });
  // Staff-only — this modal is reached from Team & Rôles, never Clients,
  // so the customer-facing "user" role has no business showing up here.
  const roles = (rolesPage?.data ?? []).filter((role: Role) => role.is_internal);

  const [roleId, setRoleId] = useState<string>(
    currentRoleId ? String(currentRoleId) : "",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (!roleId) return;
    setIsSubmitting(true);
    try {
      await onConfirm(Number(roleId));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full rounded-2xl bg-white p-5 md:p-8">
      <IconChip className="bg-navy-50 text-primary">
        <ShieldCheck className="size-5" />
      </IconChip>

      <h3 className="mt-4 text-h4 text-foreground">Changer le rôle</h3>
      <p className="mt-2 text-body-sm text-foreground-muted">
        {userName} aura immédiatement les permissions du nouveau rôle.
      </p>

      <div className="mt-5">
        <FormField label="Rôle" required>
          <Select
            value={roleId}
            onChange={setRoleId}
            placeholder="Choisir un rôle…"
            disabled={isLoading}
          >
            {roles.map((role) => (
              <option key={role.id} value={String(role.id)}>
                {role.label ?? role.name}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-2.5 md:flex-row md:items-center md:justify-end md:gap-3 [&>*]:w-full md:[&>*]:w-auto">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
        <Button
          type="button"
          variant="primary"
          disabled={!roleId || isSubmitting}
          onClick={handleConfirm}
        >
          {isSubmitting ? "Modification..." : "Changer le rôle"}
        </Button>
      </div>
    </div>
  );
}
