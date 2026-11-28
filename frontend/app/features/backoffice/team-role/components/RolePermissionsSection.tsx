import { useMemo } from "react";
import type { CheckedState } from "@/components/ui";
import {
  PermissionMatrix,
  type PermissionGroup,
  type RoleItem,
} from "@/features/backoffice/components/PermissionMatrix";
import { PERMISSION_CATALOG } from "../permission-catalog";
import { useRoles } from "../hooks";

/** Column key for the role being viewed/edited — every other role in the
 * matrix is there purely for reference, matching Figma's role view/editor
 * (node 1280:50065), which always shows the role alongside every other
 * existing role rather than behind a picker. */
export const ROLE_COLUMN_KEY = "current";

// A role holding "resource:manage" effectively has every other action on
// that same resource too (same wildcard CASL's own ability.ts documents:
// "manage… is a built-in wildcard") — but the matrix used to check each
// checkbox against the literal "resource:action" string alone, so a role
// like the seeded Super Admin (which carries "security_config:manage",
// never the individual "security_config:read"/"update" strings — those
// don't even gate anything on the backend) showed every one of that
// resource's checkboxes as unchecked despite genuinely having full access.
function hasEffectivePermission(
  permissions: { has: (value: string) => boolean },
  moduleKey: string,
  actionKey: string,
): boolean {
  if (permissions.has(`${moduleKey}:${actionKey}`)) return true;
  if (actionKey === "manage") return false;
  return permissions.has(`${moduleKey}:manage`);
}

interface RolePermissionsSectionProps {
  roleLabel: string;
  permissions: Set<string>;
  /** Omit to render the whole matrix read-only (role details, before
   * "Modifier le rôle" is clicked). */
  onPermissionChange?: (
    moduleKey: string,
    actionKey: string,
    checked: CheckedState,
  ) => void;
  /** The role being viewed/edited, excluded from the reference columns —
   * null when creating a brand new role. */
  excludeRoleId: number | null;
}

export function RolePermissionsSection({
  roleLabel,
  permissions,
  onPermissionChange,
  excludeRoleId,
}: RolePermissionsSectionProps) {
  const { data: allRolesPage } = useRoles({ limit: 100 });
  const otherRoles = (allRolesPage?.data ?? []).filter((r) => r.id !== excludeRoleId);

  const matrixRoles: RoleItem[] = [
    { key: ROLE_COLUMN_KEY, label: roleLabel },
    ...otherRoles.map((r) => ({ key: `role-${r.id}`, label: r.label ?? r.name })),
  ];

  const otherRolePermissionSets = useMemo(
    () => new Map(otherRoles.map((r) => [r.id, new Set(r.permissions ?? [])])),
    [otherRoles],
  );

  const groups: PermissionGroup[] = useMemo(
    () =>
      PERMISSION_CATALOG.flatMap((group) =>
        group.modules.map((mod) => ({
          key: mod.key,
          label: `${group.label} : ${mod.label}`,
          permissions: mod.actions.map((action) => {
            return {
              key: action.key,
              label: action.label,
              roles: {
                [ROLE_COLUMN_KEY]: hasEffectivePermission(permissions, mod.key, action.key),
                ...Object.fromEntries(
                  otherRoles.map((r) => [
                    `role-${r.id}`,
                    hasEffectivePermission(
                      otherRolePermissionSets.get(r.id) ?? new Set(),
                      mod.key,
                      action.key,
                    ),
                  ]),
                ),
              },
            };
          }),
        })),
      ),
    [permissions, otherRoles, otherRolePermissionSets],
  );

  const handleMatrixChange = (
    moduleKey: string,
    actionKey: string,
    roleKey: string,
    checked: CheckedState,
  ) => {
    if (roleKey !== ROLE_COLUMN_KEY) return; // reference columns are read-only
    onPermissionChange?.(moduleKey, actionKey, checked);
  };

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-h4 text-foreground">Permissions</h3>
      <PermissionMatrix
        roles={matrixRoles}
        groups={groups}
        readOnly={!onPermissionChange}
        editableRoleKey={ROLE_COLUMN_KEY}
        onPermissionChange={handleMatrixChange}
      />
    </div>
  );
}
