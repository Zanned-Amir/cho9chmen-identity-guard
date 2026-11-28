import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Ban, Pencil, Power, RefreshCw, Trash2 } from "lucide-react";
import { Button, Spinner, StatusPill } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { SectionCard as Card } from "@/components/common/SectionCard";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { useModal } from "@/lib/context/ModalContext";
import { useDeveloperTabs } from "@/features/backoffice/developer/constants";
import { ApiKeyPermissionsSection } from "@/features/backoffice/developer/components/ApiKeyPermissionsSection";
import { ApiKeySecretPanel } from "@/features/backoffice/developer/components/ApiKeySecretPanel";
import {
  useApiKey,
  useApiKeyUsage,
  useDeleteApiKey,
  useRevokeApiKey,
  useRotateApiKey,
  useSetApiKeyEnabled,
} from "@/features/backoffice/api-keys/hooks";
import { fromApiKeyPermissions } from "@/features/backoffice/api-keys/utils";
import { toastApiError } from "@/lib/api-error";
import { StatusActiveIcon, StatusKeyRevokedIcon, StatusPausedIcon } from "@/assets/svg";

const KEYS_LIST = "/backoffice/developer/api-keys";

const STATUS_TONE = {
  active: "success",
  disabled: "warning",
  revoked: "error",
} as const;

const STATUS_ICON = {
  active: StatusActiveIcon,
  disabled: StatusPausedIcon,
  revoked: StatusKeyRevokedIcon,
};

const STATUS_LABEL = {
  active: "Active",
  disabled: "Désactivée",
  revoked: "Révoquée",
} as const;

function UsageStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border-subtle bg-white p-4">
      <span className="text-caption text-foreground-muted">{label}</span>
      <span className="text-h4 text-foreground">{value}</span>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border-subtle py-2.5 last:border-b-0">
      <span className="text-body-sm text-foreground-secondary">{label}</span>
      <span className="text-right text-body-sm font-medium text-foreground">
        {value}
      </span>
    </div>
  );
}

/**
 * "Détail d'une clé API" — read-only.
 *
 * Editing lives on its own page. Keeping both here meant the destructive
 * actions sat beside an unsaved form, and it was never obvious whether
 * the matrix showed the key's current grants or the ones you were partway
 * through changing.
 *
 * The lifecycle actions sit at the top, beside the status they act on,
 * rather than at the foot of a long report.
 */
export default function ApiKeyDetailsPage() {
  const { key_id } = useParams();
  const id = Number(key_id);
  const navigate = useNavigate();
  const developerTabs = useDeveloperTabs();
  const ability = useAppAbility();
  const canManage = ability.can("manage", "api_key");
  const { openConfirmModal } = useModal();

  const { data: apiKey, isLoading } = useApiKey(Number.isFinite(id) ? id : null);
  const { data: usage } = useApiKeyUsage(Number.isFinite(id) ? id : null);
  const rotateKey = useRotateApiKey();
  const setEnabled = useSetApiKeyEnabled();
  const revokeKey = useRevokeApiKey();
  const deleteKey = useDeleteApiKey();

  const [rotatedKey, setRotatedKey] = useState<string | null>(null);

  const isRevoked = apiKey?.status === "revoked";

  const onRotate = () => {
    if (!apiKey) return;
    openConfirmModal({
      icon: <RefreshCw className="size-5" />,
      iconVariant: "warning",
      title: "Renouveler cette clé ?",
      description:
        "Une nouvelle clé est générée immédiatement. L'ancienne continue de fonctionner 24 h, le temps que le consommateur la remplace, puis cesse définitivement.",
      confirmLabel: "Renouveler",
      onConfirm: async () => {
        try {
          const issued = await rotateKey.mutateAsync(apiKey.id);
          toast.success("Clé renouvelée");
          setRotatedKey(issued.key);
        } catch (error) {
          toastApiError(error, "Impossible de renouveler cette clé.");
        }
      },
    });
  };

  const onToggle = async () => {
    if (!apiKey) return;
    const enabling = apiKey.status !== "active";
    try {
      await setEnabled.mutateAsync({ id: apiKey.id, enabled: enabling });
      toast.success(enabling ? "Clé réactivée" : "Clé désactivée");
    } catch (error) {
      toastApiError(error, "Impossible de changer l'état de cette clé.");
    }
  };

  const onRevoke = () => {
    if (!apiKey) return;
    openConfirmModal({
      icon: <Ban className="size-5" />,
      iconVariant: "danger",
      title: "Révoquer cette clé ?",
      description: `« ${apiKey.label} » cessera de fonctionner immédiatement et définitivement. Pour une coupure temporaire, désactivez-la plutôt.`,
      confirmLabel: "Révoquer",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await revokeKey.mutateAsync({ id: apiKey.id });
          toast.success("Clé révoquée");
        } catch (error) {
          toastApiError(error, "Impossible de révoquer cette clé.");
        }
      },
    });
  };

  const onDelete = () => {
    if (!apiKey) return;
    openConfirmModal({
      icon: <Trash2 className="size-5" />,
      iconVariant: "danger",
      title: "Supprimer cette clé ?",
      description: `« ${apiKey.label} » sera définitivement supprimée et cessera immédiatement de fonctionner. Cette action est irréversible : pour une coupure réversible, désactivez-la plutôt.`,
      confirmLabel: "Supprimer",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await deleteKey.mutateAsync({ id: apiKey.id });
          toast.success("Clé supprimée");
          navigate(KEYS_LIST);
        } catch (error) {
          toastApiError(error, "Impossible de supprimer cette clé.");
        }
      },
    });
  };

  return (
    <RequirePermission action="read" resource="api_key">
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Développeur", to: "/backoffice/developer" },
          { label: "Clés API", to: KEYS_LIST },
          { label: apiKey?.label ?? "Clé" },
        ]}
        title={apiKey?.label ?? "Clé API"}
        subtitle={
          apiKey
            ? `${apiKey.display_prefix}… · créée le ${new Date(apiKey.created_at).toLocaleDateString("fr-FR")}`
            : undefined
        }
        actions={
          apiKey && canManage && !rotatedKey ? (
            <>
              <Button
                type="button"
                variant="primary"
                onClick={() => navigate(`${KEYS_LIST}/${apiKey.id}/edit`)}
                disabled={isRevoked}
              >
                <Pencil className="size-4" />
                Modifier
              </Button>

              {/* Everything else behind the menu: editing is the one
                  routine act, the rest are decisions you take once. */}
              <DropdownActionMenu
                actions={[
                  ...(isRevoked
                    ? []
                    : [
                        {
                          label: "Renouveler la clé",
                          icon: <RefreshCw className="size-4" />,
                          onClick: onRotate,
                        },
                        {
                          label:
                            apiKey.status === "active"
                              ? "Désactiver"
                              : "Réactiver",
                          icon: <Power className="size-4" />,
                          onClick: onToggle,
                        },
                        {
                          label: "Révoquer",
                          icon: <Ban className="size-4" />,
                          onClick: onRevoke,
                        },
                        { type: "divider" as const },
                      ]),
                  {
                    label: "Supprimer",
                    icon: <Trash2 className="size-4" />,
                    destructive: true,
                    onClick: onDelete,
                  },
                ]}
              />
            </>
          ) : undefined
        }      />

      <SubNav items={developerTabs} />

      <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8">
        {isLoading || !apiKey ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : rotatedKey ? (
          <ApiKeySecretPanel
            apiKey={rotatedKey}
            onDone={() => setRotatedKey(null)}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <StatusPill tone={STATUS_TONE[apiKey.status]} icon={STATUS_ICON[apiKey.status]}>
                {STATUS_LABEL[apiKey.status]}
              </StatusPill>
              {apiKey.revoked_reason && (
                <span className="text-body-sm text-foreground-muted">
                  {apiKey.revoked_reason}
                </span>
              )}
            </div>

            {usage && (
              <Card
                title="Utilisation"
                description="Compteurs des 30 derniers jours. Sert à repérer une clé dormante ou une intégration qui s'emballe."
              >
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <UsageStat
                    label="Requêtes aujourd'hui"
                    value={String(usage.today)}
                  />
                  <UsageStat
                    label="7 derniers jours"
                    value={String(usage.last7Days)}
                  />
                  <UsageStat
                    label="Erreurs aujourd'hui"
                    value={String(usage.errorsToday)}
                  />
                  <UsageStat
                    label="Quota dépassé"
                    value={String(usage.rateLimitedToday)}
                  />
                </div>
                <p className="text-caption text-foreground-muted">
                  {apiKey.last_used_at
                    ? `Dernière utilisation le ${new Date(apiKey.last_used_at).toLocaleString("fr-FR")}${apiKey.last_used_ip ? ` depuis ${apiKey.last_used_ip}` : ""}.`
                    : "Cette clé n'a jamais servi."}
                </p>
              </Card>
            )}

            <Card
              title="Identité & validité"
              description="Modifiable depuis « Modifier »."
            >
              <div className="flex max-w-2xl flex-col">
                <DetailRow label="Nom" value={apiKey.label} />
                {/* The public half in full. Only the secret is withheld,
                    and having this lets an admin match the key against
                    their access logs. */}
                <DetailRow
                  label="Identifiant"
                  value={`${apiKey.display_prefix.split("_").slice(0, 2).join("_")}_${apiKey.key_id}`}
                />
                <DetailRow label="Secret" value="Jamais affiché après la création" />
                <DetailRow label="Environnement" value={apiKey.environment} />
                <DetailRow
                  label="Expiration"
                  value={
                    apiKey.expires_at
                      ? new Date(apiKey.expires_at).toLocaleDateString("fr-FR", {
                          dateStyle: "medium",
                        })
                      : "Sans échéance"
                  }
                />
                <DetailRow
                  label="Adresses IP autorisées"
                  value={
                    apiKey.allowed_ips?.length
                      ? apiKey.allowed_ips.join(", ")
                      : "Aucune restriction"
                  }
                />
              </div>
            </Card>

            {/* No onPermissionChange, so the matrix renders as a read-only
                reference view. */}
            <ApiKeyPermissionsSection
              keyLabel={apiKey.label}
              permissions={fromApiKeyPermissions(apiKey)}
            />
          </>
        )}
      </div>
    </RequirePermission>
  );
}
