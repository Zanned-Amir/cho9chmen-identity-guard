import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Button, Spinner, type CheckedState } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { useDeveloperTabs } from "@/features/backoffice/developer/constants";
import { ApiKeyPermissionsSection } from "@/features/backoffice/developer/components/ApiKeyPermissionsSection";
import { ApiKeyIdentitySection } from "@/features/backoffice/developer/components/ApiKeyFormSections";
import { DEFAULT_LIFETIME_DAYS } from "@/features/backoffice/api-keys/constants";
import { useApiKey, useUpdateApiKey } from "@/features/backoffice/api-keys/hooks";
import {
  fromApiKeyPermissions,
  toApiKeyPermissions,
} from "@/features/backoffice/api-keys/utils";
import { toastApiError } from "@/lib/api-error";

const KEYS_LIST = "/backoffice/developer/api-keys";

/**
 * "Modifier une clé API" — editing only.
 *
 * Split from the detail screen deliberately. One page that was both a
 * report and a form meant the destructive actions (renouveler, révoquer)
 * sat next to an unsaved edit, and it was never obvious whether what you
 * were looking at was the current state or your pending changes. Reading
 * and changing are now separate places, the way the rest of the admin
 * treats them.
 */
export default function ApiKeyEditPage() {
  const { key_id } = useParams();
  const id = Number(key_id);
  const navigate = useNavigate();
  const developerTabs = useDeveloperTabs();

  const { data: apiKey, isLoading } = useApiKey(Number.isFinite(id) ? id : null);
  const updateKey = useUpdateApiKey();

  // Drafts, not a copy of the server state: each starts null and only
  // holds a value once that field is actually edited, so the displayed
  // value falls through to whatever the server last said. Avoids seeding
  // state from an effect, and a background refetch cannot clobber an edit
  // in progress because there is nothing to clobber.
  const [labelDraft, setLabelDraft] = useState<string | null>(null);
  const [ipsDraft, setIpsDraft] = useState<string[] | null>(null);
  const [lifetimeDraft, setLifetimeDraft] = useState<string | null>(null);
  const [permissionsDraft, setPermissionsDraft] = useState<Set<string> | null>(
    null,
  );
  const [isSaving, setIsSaving] = useState(false);

  const label = labelDraft ?? apiKey?.label ?? "";
  const allowedIps = ipsDraft ?? apiKey?.allowed_ips ?? [];
  const lifetimeDays = lifetimeDraft ?? String(DEFAULT_LIFETIME_DAYS);
  const permissions = useMemo(
    () => permissionsDraft ?? fromApiKeyPermissions(apiKey),
    [permissionsDraft, apiKey],
  );

  const isDirty =
    labelDraft !== null ||
    ipsDraft !== null ||
    lifetimeDraft !== null ||
    permissionsDraft !== null;

  const detailHref = `${KEYS_LIST}/${id}`;
  const isRevoked = apiKey?.status === "revoked";

  const handlePermissionChange = (
    resource: string,
    action: string,
    checked: CheckedState,
  ) => {
    setPermissionsDraft(() => {
      const next = new Set(permissions);
      const entry = `${resource}:${action}`;
      if (checked === true) next.add(entry);
      else next.delete(entry);
      return next;
    });
  };

  const onSave = async () => {
    if (!apiKey) return;
    setIsSaving(true);
    try {
      await updateKey.mutateAsync({
        id: apiKey.id,
        payload: {
          label: label.trim(),
          permissions: toApiKeyPermissions(permissions),
          expires_in_days: Number(lifetimeDays),
          allowed_ips: allowedIps,
        },
      });
      toast.success("Clé API mise à jour");
      navigate(detailHref);
    } catch (error) {
      toastApiError(error, "Impossible de mettre à jour cette clé.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <RequirePermission action="manage" resource="api_key">
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Développeur", to: "/backoffice/developer" },
          { label: "Clés API", to: KEYS_LIST },
          { label: apiKey?.label ?? "Clé", to: detailHref },
          { label: "Modifier" },
        ]}
        title={apiKey ? `Modifier « ${apiKey.label} »` : "Modifier la clé"}
        subtitle="Le nom, la validité et les autorisations. Le secret ne change pas ici : utilisez Renouveler."
      />

      <SubNav items={developerTabs} />

      <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8">
        {isLoading || !apiKey ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : (
          <>
            {isRevoked && (
              <p className="rounded-xl border border-border bg-background-subtle p-4 text-body-sm text-foreground-secondary">
                Cette clé est révoquée. Elle ne peut plus être modifiée ni
                remise en service.
              </p>
            )}

            <ApiKeyIdentitySection
              label={label}
              onLabelChange={setLabelDraft}
              lifetimeDays={lifetimeDays}
              onLifetimeChange={setLifetimeDraft}
              allowedIps={allowedIps}
              onAllowedIpsChange={setIpsDraft}
              isEditing
            />

            <ApiKeyPermissionsSection
              keyLabel={label || apiKey.label}
              permissions={permissions}
              onPermissionChange={isRevoked ? undefined : handlePermissionChange}
            />

            {/* Saving stays at the bottom, after everything it saves. */}
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-subtle pt-5">
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate(detailHref)}
              >
                Annuler
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={onSave}
                disabled={isRevoked || !isDirty || isSaving}
              >
                {isSaving ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </div>
          </>
        )}
      </div>
    </RequirePermission>
  );
}
