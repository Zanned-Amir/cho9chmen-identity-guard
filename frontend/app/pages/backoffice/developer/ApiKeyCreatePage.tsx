import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button, type CheckedState } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { useDeveloperTabs } from "@/features/backoffice/developer/constants";
import { ApiKeyPermissionsSection } from "@/features/backoffice/developer/components/ApiKeyPermissionsSection";
import { ApiKeySecretPanel } from "@/features/backoffice/developer/components/ApiKeySecretPanel";
import { ApiKeyIdentitySection } from "@/features/backoffice/developer/components/ApiKeyFormSections";
import { DEFAULT_LIFETIME_DAYS } from "@/features/backoffice/api-keys/constants";
import { useCreateApiKey } from "@/features/backoffice/api-keys/hooks";
import { toApiKeyPermissions } from "@/features/backoffice/api-keys/utils";
import { toastApiError } from "@/lib/api-error";

const KEYS_LIST = "/backoffice/developer/api-keys";

/**
 * "Nouvelle clé API" — a full page, matching how a role is created.
 *
 * It was a dialog first, and that was the wrong shape: the grant matrix
 * is a table, and a table of capabilities plus the endpoints each one
 * unlocks does not fit a column of modal width. Same reasoning that puts
 * role creation on its own page rather than in a popup.
 */
export default function ApiKeyCreatePage() {
  const navigate = useNavigate();
  const developerTabs = useDeveloperTabs();
  const createKey = useCreateApiKey();

  const [label, setLabel] = useState("");
  const [allowedIps, setAllowedIps] = useState<string[]>([]);
  const [lifetimeDays, setLifetimeDays] = useState(String(DEFAULT_LIFETIME_DAYS));
  const [permissions, setPermissions] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);

  /** The secret, held only until the admin confirms they've copied it.
   * Never refetched — the server keeps a hash and nothing else. */
  const [issuedKey, setIssuedKey] = useState<string | null>(null);

  const handlePermissionChange = (
    resource: string,
    action: string,
    checked: CheckedState,
  ) => {
    setPermissions((current) => {
      const next = new Set(current);
      const entry = `${resource}:${action}`;
      if (checked === true) next.add(entry);
      else next.delete(entry);
      return next;
    });
  };

  const hasLabel = label.trim().length > 0;
  const hasPermission = permissions.size > 0;
  const canSubmit = hasLabel && hasPermission && !isSubmitting;

  const onSubmit = async () => {
    if (!canSubmit) return;
    setIsSubmitting(true);
    try {
      const issued = await createKey.mutateAsync({
        label: label.trim(),
        permissions: toApiKeyPermissions(permissions),
        expires_in_days: Number(lifetimeDays),
        allowed_ips: allowedIps,
      });
      toast.success("Clé API créée");
      setIssuedKey(issued.key);
    } catch (error) {
      toastApiError(error, "Impossible de créer cette clé.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <RequirePermission action="manage" resource="api_key">
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Développeur", to: "/backoffice/developer" },
          { label: "Clés API", to: KEYS_LIST },
          { label: "Nouvelle clé" },
        ]}
        title="Nouvelle clé API"
        subtitle="Accès en lecture au catalogue et aux statistiques, limité à ce que vous cochez."
      />

      <SubNav items={developerTabs} />

      <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8">
        {issuedKey ? (
          // The form is gone once the key exists: re-submitting it would
          // mint a second credential nobody asked for.
          <ApiKeySecretPanel
            apiKey={issuedKey}
            onDone={() => navigate(KEYS_LIST)}
          />
        ) : (
          <>
            <ApiKeyIdentitySection
              label={label}
              onLabelChange={setLabel}
              lifetimeDays={lifetimeDays}
              onLifetimeChange={setLifetimeDays}
              allowedIps={allowedIps}
              onAllowedIpsChange={setAllowedIps}
            />

            <ApiKeyPermissionsSection
              keyLabel={label || "Nouvelle clé"}
              permissions={permissions}
              onPermissionChange={handlePermissionChange}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-5">
              {/* A disabled button that won't say why is its own small
                  mystery, so the reason sits opposite it. */}
              <p className="text-caption text-foreground-muted">
                {!hasLabel
                  ? "Donnez un nom à cette clé."
                  : !hasPermission
                    ? "Cochez au moins une autorisation."
                    : ""}
              </p>

              <div className="ml-auto flex items-center gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => navigate(KEYS_LIST)}
                >
                  Annuler
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={onSubmit}
                  disabled={!canSubmit}
                >
                  {isSubmitting ? "Création..." : "Créer la clé"}
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </RequirePermission>
  );
}
