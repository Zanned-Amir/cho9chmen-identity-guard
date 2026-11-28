import { type HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Checkbox, type CheckedState } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

const matrixVariants = cva(
  "w-full overflow-hidden rounded-2xl border border-border bg-background",
  {
    variants: {
      size: {
        default: "",
        compact: "[&_td]:py-2 [&_th]:py-2",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);

export interface RoleItem {
  key: string;
  label: string;
}

export interface PermissionAction {
  key: string;
  label: string;
  roles: Record<string, CheckedState>;
}

export interface PermissionGroup {
  key: string;
  label: string;
  permissions: PermissionAction[];
}

export interface PermissionMatrixProps
  extends HTMLAttributes<HTMLDivElement>, VariantProps<typeof matrixVariants> {
  roles: RoleItem[];
  groups: PermissionGroup[];
  onPermissionChange?: (
    moduleKey: string,
    actionKey: string,
    roleKey: string,
    checked: CheckedState,
  ) => void;
  /** When set, only this role's column is interactive — every other
   * column (e.g. roles added just for side-by-side comparison) renders
   * its checkboxes read-only. Omit to keep every column editable. */
  editableRoleKey?: string;
  /** Disables every column — the whole matrix becomes a read-only
   * reference view (role details page before "Modifier le rôle"). */
  readOnly?: boolean;
}

export function PermissionMatrix({
  className,
  size,
  roles,
  groups,
  onPermissionChange,
  editableRoleKey,
  readOnly = false,
  ...props
}: PermissionMatrixProps) {
  return (
    <div className={cn(matrixVariants({ size }), className)} {...props}>
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-background-subtle">
            <th className="px-5 py-3.5 text-left text-overline text-foreground-secondary uppercase tracking-wider">
              Module / Permission
            </th>
            {roles.map((role) => (
              <th
                key={role.key}
                className="w-[120px] px-3 py-3.5 text-center text-overline text-foreground-secondary uppercase tracking-wider"
              >
                {role.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <PermissionGroupRows
              key={group.key}
              group={group}
              roles={roles}
              onPermissionChange={onPermissionChange}
              editableRoleKey={editableRoleKey}
              readOnly={readOnly}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PermissionGroupRows({
  group,
  roles,
  onPermissionChange,
  editableRoleKey,
  readOnly,
}: {
  group: PermissionGroup;
  roles: RoleItem[];
  onPermissionChange?: PermissionMatrixProps["onPermissionChange"];
  editableRoleKey?: string;
  readOnly?: boolean;
}) {
  return (
    <>
      <tr className="bg-background-subtle/50">
        <td
          colSpan={roles.length + 1}
          className="px-5 py-2.5 text-label text-foreground font-semibold"
        >
          {group.label}
        </td>
      </tr>

      {group.permissions.map((perm) => (
        <tr
          key={perm.key}
          className="border-t border-border hover:bg-background-subtle/30 transition-colors"
        >
          <td className="px-5 py-3 pl-8 text-body-sm text-foreground">
            {perm.label}
          </td>

          {roles.map((role) => {
            const isReadOnly =
              readOnly || (editableRoleKey !== undefined && role.key !== editableRoleKey);
            return (
              <td key={role.key} className="w-[120px] px-3 py-3 text-center">
                <div className="flex items-center justify-center">
                  <Checkbox
                    checked={perm.roles[role.key] ?? false}
                    disabled={isReadOnly}
                    onCheckedChange={(checked) =>
                      onPermissionChange?.(group.key, perm.key, role.key, checked)
                    }
                  />
                </div>
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}
