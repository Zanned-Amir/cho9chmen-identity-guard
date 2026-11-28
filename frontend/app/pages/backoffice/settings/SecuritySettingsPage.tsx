import { Link } from "react-router";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { toastApiError } from "@/lib/api-error";
import { ChevronRight, LogOut } from "lucide-react";
import { Button, Input, Select, Spinner } from "@/components/ui";
import { Toggle } from "@/components/ui/toggle";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { SettingRow } from "@/features/backoffice/components/SettingRow";
import { useSettingsTabs } from "@/features/backoffice/settings/constants";
import { useStoreConfig, useUpdateSecurityConfig } from "@/features/config/hooks";
import {
  useCurrentSession,
  useMySessions,
  useRevokeMySession,
} from "@/features/backoffice/team-role/hooks";
import { SessionsTable } from "@/features/backoffice/team-role/components/SessionsTable";
import { useModal } from "@/lib/context/ModalContext";
import { getDirtyValues } from "@/lib/forms";
import type { StoreConfig, UpdateSecurityConfigPayload } from "@/features/config/api";
import type { TeamSession } from "@/features/backoffice/team-role/api";
import { RequirePermission } from "@/features/auth/components/RequirePermission";

const PASSWORD_POLICY_LABELS: Record<string, string> = {
  min_8: "8 caractères minimum",
  min_10: "10 caractères minimum",
  min_12_with_symbol: "12 caractères + symbole",
  min_12_with_upper_lower_number_symbol: "12 car. + maj/min/chiffre/symbole",
};

const SESSION_EXPIRATION_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 60, label: "Après 1 heure" },
  { minutes: 60 * 24, label: "Après 1 jour" },
  { minutes: 60 * 24 * 7, label: "Après 7 jours" },
  { minutes: 60 * 24 * 30, label: "Après 30 jours" },
  { minutes: 60 * 24 * 90, label: "Après 90 jours" },
];

function SecuritySettingsPageContent() {
  const settingsTabs = useSettingsTabs();
  const { data: config, isLoading } = useStoreConfig();

  return (
    <>
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Paramètres", to: "/backoffice/settings/general" },
          { label: "Sécurité" },
        ]}
        title="Sécurité"
        subtitle="Authentification, mots de passe et sessions."
      />

      <SubNav items={settingsTabs} />

      <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8">
        {isLoading || !config ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : (
          <SecuritySettingsContent config={config} />
        )}
      </div>
    </>
  );
}

function SecuritySettingsContent({ config }: { config: StoreConfig }) {
  const ability = useAppAbility();
  const canUpdate = ability.can("update", "security_config");
  const updateSecurity = useUpdateSecurityConfig();
  const { openConfirmModal } = useModal();
  const { data: currentSession } = useCurrentSession();
  const { data: sessionsPage, isLoading: sessionsLoading } = useMySessions({ limit: 20 });
  const revokeMySession = useRevokeMySession();

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { isDirty, isSubmitting, dirtyFields },
  } = useForm<UpdateSecurityConfigPayload>({
    defaultValues: {
      backoffice_m2fa_enabled: config.backoffice_m2fa_enabled,
      require_email_confirmation: config.require_email_confirmation,
      backoffice_password_policy: config.backoffice_password_policy,
      session_expiration_minutes: config.session_expiration_minutes,
      alert_on_new_device: config.alert_on_new_device,
      turnstile_enabled: config.turnstile_enabled,
      turnstile_site_key: config.turnstile_site_key ?? "",
    },
  });

  const onSubmit = async (values: UpdateSecurityConfigPayload) => {
    // Only what actually changed — not the whole form — so this can't
    // clobber a field someone else changed elsewhere in the meantime.
    // Falls back to the full values if dirtyFields somehow comes back empty
    // despite isDirty being true (the only way Enregistrer was clickable at
    // all) — that mismatch must never turn into a click that saves nothing.
    let dirty = getDirtyValues(dirtyFields, values);
    if (Object.keys(dirty).length === 0) dirty = values;

    try {
      const saved = await updateSecurity.mutateAsync(dirty);
      toast.success("Paramètres de sécurité enregistrés");
      reset({
        backoffice_m2fa_enabled: saved.backoffice_m2fa_enabled,
      require_email_confirmation: saved.require_email_confirmation,
        backoffice_password_policy: saved.backoffice_password_policy,
        session_expiration_minutes: saved.session_expiration_minutes,
        alert_on_new_device: saved.alert_on_new_device,
        turnstile_enabled: saved.turnstile_enabled,
        turnstile_site_key: saved.turnstile_site_key ?? "",
      });
    } catch (error) {
      toastApiError(error, "Impossible d'enregistrer les paramètres de sécurité.");
    }
  };

  const handleRevoke = (session: TeamSession) => {
    openConfirmModal({
      icon: <LogOut className="size-5" />,
      iconVariant: "danger",
      title: "Déconnecter cette session ?",
      description: `Cet appareil (${session.device_type ?? "inconnu"}) devra se reconnecter avec votre mot de passe.`,
      confirmLabel: "Déconnecter",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await revokeMySession.mutateAsync(session.id);
          toast.success("Session déconnectée");
        } catch (error) {
          toastApiError(error, "Impossible de déconnecter cette session.");
        }
      },
    });
  };

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
        <div className="rounded-2xl border border-border bg-white p-6">
          <h2 className="mb-2 text-h4 text-foreground">Sécurité du compte</h2>

          <SettingRow
            title="Authentification à deux facteurs"
            description="Ajoutez une étape de vérification à la connexion pour toute l'équipe."
          >
            <Controller
              control={control}
              name="backoffice_m2fa_enabled"
              render={({ field }) => (
                <Toggle pressed={field.value} onPressedChange={field.onChange} disabled={!canUpdate} />
              )}
            />
          </SettingRow>

          <SettingRow
            title="Confirmation d'e-mail à l'inscription"
            description="Un nouveau compte doit confirmer son adresse avant d'être vérifié. Désactivez-le pour créer des comptes déjà vérifiés. Utile en pré-production, ou quand un administrateur inscrit un collègue lui-même."
          >
            <Controller
              control={control}
              name="require_email_confirmation"
              render={({ field }) => (
                <Toggle pressed={field.value} onPressedChange={field.onChange} disabled={!canUpdate} />
              )}
            />
          </SettingRow>

          <SettingRow
            title="Politique de mot de passe"
            description="Exigences minimales pour les mots de passe de l'équipe."
          >
            <Controller
              control={control}
              name="backoffice_password_policy"
              render={({ field }) => (
                <Select value={field.value} onChange={field.onChange} className="w-56" disabled={!canUpdate}>
                  {Object.entries(PASSWORD_POLICY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              )}
            />
          </SettingRow>

          <SettingRow
            title="Expiration de session"
            description="Déconnexion automatique après inactivité."
          >
            <Controller
              control={control}
              name="session_expiration_minutes"
              render={({ field }) => (
                <Select
                  value={String(field.value)}
                  onChange={(value) => field.onChange(Number(value))}
                  className="w-56"
                  disabled={!canUpdate}
                >
                  {SESSION_EXPIRATION_OPTIONS.map((option) => (
                    <option key={option.minutes} value={String(option.minutes)}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              )}
            />
          </SettingRow>

          <SettingRow
            title="Alertes de connexion"
            description="E-mail à chaque connexion depuis un nouvel appareil."
          >
            <Controller
              control={control}
              name="alert_on_new_device"
              render={({ field }) => (
                <Toggle pressed={field.value} onPressedChange={field.onChange} disabled={!canUpdate} />
              )}
            />
          </SettingRow>
        </div>

        <div className="rounded-2xl border border-border bg-white p-6">
          <h2 className="mb-2 text-h4 text-foreground">Cloudflare Turnstile</h2>
          <p className="mb-4 text-body-sm text-foreground-muted">
            Vérification anti-robot sur la connexion par mot de passe et sur la commande passée en
            invité. Ce sont les deux seuls formulaires sans compte derrière eux, donc les seuls à limiter en cas d'abus.
            N'affecte pas la connexion via Google/Facebook/GitHub.
          </p>

          <SettingRow
            title="Activer Turnstile"
            description="Nécessite une clé de site Cloudflare configurée ci-dessous pour prendre effet."
          >
            <Controller
              control={control}
              name="turnstile_enabled"
              render={({ field }) => (
                <Toggle pressed={!!field.value} onPressedChange={field.onChange} disabled={!canUpdate} />
              )}
            />
          </SettingRow>

          <SettingRow
            title="Clé de site (publique)"
            description="Depuis le tableau de bord Cloudflare Turnstile. La clé secrète associée se configure côté serveur (TURNSTILE_SECRET_KEY), jamais ici."
          >
            <Controller
              control={control}
              name="turnstile_site_key"
              render={({ field }) => (
                <Input
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  placeholder="0x4AAAAAAA..."
                  className="w-72"
                  disabled={!canUpdate}
                />
              )}
            />
          </SettingRow>

          {watch("turnstile_enabled") && !watch("turnstile_site_key") && (
            <p className="text-caption text-warning">
              Activé sans clé de site : le widget ne s'affichera nulle part tant qu'une clé n'est pas
              renseignée.
            </p>
          )}
        </div>

        {canUpdate && (
          <div className="flex items-center justify-between">
            <p className="text-body-sm font-medium text-warning">
              {isDirty ? "● Modifications non enregistrées" : ""}
            </p>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => reset()}
                disabled={!isDirty}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={!isDirty || isSubmitting}>
                {isSubmitting ? "Enregistrement..." : "Enregistrer les modifications"}
              </Button>
            </div>
          </div>
        )}
      </form>

      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-h4 text-foreground">Sessions actives</h2>
            <p className="text-body-sm text-foreground-muted">
              Les appareils actuellement connectés à votre compte. Déconnectez ceux que
              vous ne reconnaissez pas.
            </p>
            <Link
              to="/backoffice/team/sessions"
              className="text-body-sm font-medium text-accent hover:underline"
            >
              Voir les sessions de toute l'équipe<ChevronRight className="ml-1 inline size-[1em] shrink-0 align-[-0.125em]" />
            </Link>
          </div>
        </div>

        {sessionsLoading ? (
          <div className="flex justify-center py-5 md:py-8">
            <Spinner />
          </div>
        ) : (
          <SessionsTable
            sessions={sessionsPage?.data ?? []}
            onRevoke={handleRevoke}
            canManage
            currentSessionId={currentSession?.id ?? null}
            showMemberColumn={false}
          />
        )}
      </div>
    </>
  );
}

/** Gated on security_config:read — the same resource this page already checks
 * for its own actions. The sidebar hides the section without it, but the
 * route stayed reachable by URL. */
export default function SecuritySettingsPage() {
  return (
    <RequirePermission action="read" resource="security_config">
      <SecuritySettingsPageContent />
    </RequirePermission>
  );
}
