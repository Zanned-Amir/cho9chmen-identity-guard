import { useMemo } from "react";
import { KeyRound, TriangleAlert } from "lucide-react";
import { Spinner, type CheckedState } from "@/components/ui";
import {
  PermissionMatrix,
  type PermissionGroup,
} from "@/features/backoffice/components/PermissionMatrix";
import { useApiKeyCapabilities } from "@/features/backoffice/api-keys/hooks";

/** The single editable column. Unlike the roles matrix there are no
 * reference columns: comparing one API key's grants against another's
 * tells you nothing useful, since each is issued for one integration. */
const KEY_COLUMN = "api-key";

interface ApiKeyPermissionsSectionProps {
  keyLabel: string;
  /** Selected grants as `resource:action` strings, the same flattened
   * form the roles matrix uses. */
  permissions: Set<string>;
  /** Omit to render read-only. */
  onPermissionChange?: (
    resource: string,
    action: string,
    checked: CheckedState,
  ) => void;
}

/**
 * The grant matrix for an API key, built on the same PermissionMatrix the
 * roles screens use — so granting a key a capability looks and behaves
 * exactly like granting a role a permission.
 *
 * The rows come from the server, which derives them from the decorators
 * on the real external controllers. That is the whole point: an endpoint
 * added there appears here on the next deploy, and a capability cannot be
 * granted before an endpoint exists to honour it.
 */
export function ApiKeyPermissionsSection({
  keyLabel,
  permissions,
  onPermissionChange,
}: ApiKeyPermissionsSectionProps) {
  const { data, isLoading, isError } = useApiKeyCapabilities();
  const capabilities = useMemo(() => data?.capabilities ?? [], [data]);

  const everyEntry = useMemo(
    () =>
      capabilities.flatMap((capability) =>
        capability.actions.map((action) => `${capability.resource}:${action}`),
      ),
    [capabilities],
  );

  const allSelected =
    everyEntry.length > 0 && everyEntry.every((entry) => permissions.has(entry));

  const toggleAll = () => {
    if (!onPermissionChange) return;
    // Driven through the same per-entry callback the checkboxes use, so
    // the parent keeps one way of updating its draft and this cannot
    // drift from what a manual click does.
    const next = !allSelected;
    for (const entry of everyEntry) {
      const separator = entry.indexOf(":");
      const resource = entry.slice(0, separator);
      const action = entry.slice(separator + 1);
      if (permissions.has(entry) !== next) {
        onPermissionChange(resource, action, next);
      }
    }
  };

  const groups: PermissionGroup[] = useMemo(
    () =>
      capabilities.map((capability) => ({
        key: capability.resource,
        // Endpoints when the grant unlocks routes, the server-supplied
        // description when it only enriches responses (images) — so no row
        // is left as a bare resource name the admin has to guess at.
        label:
          capability.endpoints.length > 0
            ? `${capability.resource} : ${capability.endpoints
                .map((endpoint) => `${endpoint.method} ${endpoint.path}`)
                .join(" · ")}`
            : capability.description
              ? `${capability.resource} : ${capability.description}`
              : capability.resource,
        permissions: capability.actions.map((action) => ({
          key: action,
          label: action,
          roles: {
            [KEY_COLUMN]: permissions.has(`${capability.resource}:${action}`),
          },
        })),
      })),
    [capabilities, permissions],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-h4 text-foreground">Autorisations</h3>
          <p className="text-body-sm text-foreground-muted">
            Une clé ne peut faire que ce qui est coché ici. Rien n'est accordé
            par défaut.
          </p>
        </div>

        {onPermissionChange && groups.length > 0 && (
          <button
            type="button"
            onClick={toggleAll}
            className="shrink-0 text-body-sm font-medium text-accent-text hover:underline"
          >
            {allSelected ? "Tout décocher" : "Tout sélectionner"}
          </button>
        )}
      </div>

      {/* Each state says something. A bordered empty box tells the admin
          nothing about whether it is loading, broken, or genuinely empty. */}
      {isLoading ? (
        <div className="flex items-center justify-center gap-3 rounded-xl border border-border py-10">
          <Spinner />
          <span className="text-body-sm text-foreground-secondary">
            Chargement des autorisations…
          </span>
        </div>
      ) : isError ? (
        <div className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-error" />
          <p className="text-body-sm text-error">
            Impossible de charger les autorisations disponibles. Rechargez la
            page. Sans cette liste, aucune clé ne peut être créée.
          </p>
        </div>
      ) : groups.length === 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-background-subtle p-4">
          <KeyRound className="mt-0.5 size-5 shrink-0 text-foreground-muted" />
          <p className="text-body-sm text-foreground-secondary">
            Aucune autorisation n'est encore exposée par l'API. Une clé n'aurait
            rien à lire pour l'instant.
          </p>
        </div>
      ) : (
        <PermissionMatrix
          roles={[{ key: KEY_COLUMN, label: keyLabel || "Nouvelle clé" }]}
          groups={groups}
          readOnly={!onPermissionChange}
          editableRoleKey={KEY_COLUMN}
          onPermissionChange={(resource, action, roleKey, checked) => {
            if (roleKey !== KEY_COLUMN) return;
            onPermissionChange?.(resource, action, checked);
          }}
        />
      )}
    </div>
  );
}
