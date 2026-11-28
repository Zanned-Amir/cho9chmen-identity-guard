import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { toastApiError } from "@/lib/api-error";
import { Button, Spinner, Textarea } from "@/components/ui";
import { Toggle } from "@/components/ui/toggle";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { SettingRow } from "@/features/backoffice/components/SettingRow";
import { FormField } from "@/features/backoffice/components/FormField";
import { useDeveloperTabs } from "@/features/backoffice/developer/constants";
import {
  useStoreConfig,
  useUpdateMaintenanceConfig,
  useUpdateNotificationsConfig,
} from "@/features/config/hooks";
import { getDirtyValues } from "@/lib/forms";
import type { StoreConfig } from "@/features/config/api";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Resolver } from "react-hook-form";
import {
  checkoutDisabledSchema,
  contactFormDisabledSchema,
  maintenanceSchema,
} from "@/features/backoffice/settings/pages-schema";
import { RequirePermission } from "@/features/auth/components/RequirePermission";

/** "Développeur" — its own top-level sidebar section (was a tab under
 * Paramètres). The settings tabs are what a shop owner configures;
 * these are technical controls with their own permission, and more are
 * coming, so they get their own section and subnav instead of making
 * Paramètres longer each time.
 *
 * Technical/ops toggles, split out from "Notifications &
 * e-mails" (that page is per-admin inbox preferences; this one is
 * store-wide send/pause switches an admin flips for maintenance/deploys,
 * a different audience and a different permission — notifications_config,
 * not the per-admin UserSettings this page's neighbor writes to). Same
 * "own card, own save action, own permission" split as
 * PaymentsSettingsPage/SecuritySettingsPage.
 *
 * "Mode maintenance" moved here from "Général" — same reasoning, own
 * dedicated /config/maintenance endpoint and own maintenance_config
 * permission, not folded into the general config:manage anymore.
 *
 * "Désactiver le checkout" is its own card/form/submit right below it —
 * same endpoint (both are store-availability switches), but deliberately
 * a separate toggle: full maintenance takes the whole storefront down and
 * makes the backoffice read-only, this refuses only the checkout
 * submission, so it can be flipped on its own for something narrower
 * (a payment-gateway incident, a stock reconciliation) without the rest
 * of the site — or the backoffice — going down with it. */
export default function DeveloperPage() {
  const developerTabs = useDeveloperTabs();
  const { data: config, isLoading } = useStoreConfig();

  return (
    // This page had no guard at all, unlike every other settings page:
    // any internal user could reach maintenance mode, the mail-channel
    // switches and the deployment controls just by typing the URL.
    <RequirePermission action="read" resource="maintenance_config">
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Développeur" },
        ]}
        title="Développeur"
        subtitle="Réglages techniques : maintenance, canaux d'envoi et déploiement."
      />

      <SubNav items={developerTabs} />

      <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8">
        {isLoading || !config ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : (
          <>
            <MaintenanceCard config={config} />
            <CheckoutDisabledCard config={config} />
            <ContactFormDisabledCard config={config} />
            <NotificationChannelSwitches storeConfig={config} />
          </>
        )}
      </div>
    </RequirePermission>
  );
}

interface MaintenanceFormValues {
  is_under_maintenance: boolean;
  maintenance_message: string;
  maintenance_blocks_backoffice: boolean;
}

function MaintenanceCard({ config }: { config: StoreConfig }) {
  const ability = useAppAbility();
  const canUpdate = ability.can("update", "maintenance_config");
  const updateConfig = useUpdateMaintenanceConfig();

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    formState: { isDirty, isSubmitting, dirtyFields },
  } = useForm<MaintenanceFormValues>({
    // Mirrors the config DTO — see features/backoffice/settings/pages-schema.ts.
    resolver: zodResolver(maintenanceSchema) as Resolver<MaintenanceFormValues>,
    defaultValues: {
      is_under_maintenance: config.is_under_maintenance ?? false,
      maintenance_message: config.maintenance_message ?? "",
      maintenance_blocks_backoffice: config.maintenance_blocks_backoffice ?? false,
    },
  });

  const isUnderMaintenance = watch("is_under_maintenance");

  const onSubmit = async (values: MaintenanceFormValues) => {
    // Falls back to the full values if dirtyFields somehow comes back empty
    // despite isDirty being true (the only way Enregistrer was clickable at
    // all) — that mismatch must never turn into a click that saves nothing.
    let dirty = getDirtyValues(dirtyFields, values);
    if (Object.keys(dirty).length === 0) dirty = values;

    try {
      const saved = await updateConfig.mutateAsync({
        ...(dirty.is_under_maintenance !== undefined && {
          is_under_maintenance: dirty.is_under_maintenance,
        }),
        ...(dirty.maintenance_message !== undefined && {
          maintenance_message: dirty.maintenance_message || undefined,
        }),
        ...(dirty.maintenance_blocks_backoffice !== undefined && {
          maintenance_blocks_backoffice: dirty.maintenance_blocks_backoffice,
        }),
      });
      toast.success("Mode maintenance mis à jour");
      reset({
        is_under_maintenance: saved.is_under_maintenance ?? false,
        maintenance_message: saved.maintenance_message ?? "",
        maintenance_blocks_backoffice: saved.maintenance_blocks_backoffice ?? false,
      });
    } catch (error) {
      toastApiError(error, "Impossible d'enregistrer ce réglage.");
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <h2 className="mb-2 text-h4 text-foreground">Maintenance</h2>

        <SettingRow
          title="Mode maintenance"
          description="Affiche une page d'indisponibilité aux clients sur la boutique."
        >
          <Controller
            control={control}
            name="is_under_maintenance"
            render={({ field }) => (
              <Toggle pressed={field.value} onPressedChange={field.onChange} disabled={!canUpdate} />
            )}
          />
        </SettingRow>

        {isUnderMaintenance && (
          <>
            <FormField
              label="Message de maintenance"
              helperText="Affiché à la place de la boutique tant que le mode est actif."
              className="pt-2"
            >
              <Textarea
                rows={3}
                placeholder="Nous revenons très vite !"
                disabled={!canUpdate}
                {...register("maintenance_message")}
              />
            </FormField>

            <SettingRow
              title="Bloquer aussi le back-office"
              description="Par défaut, l'équipe garde un accès complet pendant la maintenance : seule la boutique est indisponible. À activer seulement pour une situation plus lourde (migration en cours, incident sur les données) où les actions de l'équipe doivent elles aussi être bloquées."
              className="pt-2"
            >
              <Controller
                control={control}
                name="maintenance_blocks_backoffice"
                render={({ field }) => (
                  <Toggle pressed={field.value} onPressedChange={field.onChange} disabled={!canUpdate} />
                )}
              />
            </SettingRow>
          </>
        )}
      </div>

      {canUpdate && (
        <div className="flex items-center justify-between">
          <p className="text-body-sm font-medium text-warning">
            {isDirty ? "● Modifications non enregistrées" : ""}
          </p>
          <div className="flex items-center gap-3">
            <Button type="button" variant="secondary" onClick={() => reset()} disabled={!isDirty}>
              Annuler
            </Button>
            <Button type="submit" disabled={!isDirty || isSubmitting}>
              {isSubmitting ? "Enregistrement..." : "Enregistrer les modifications"}
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}

interface CheckoutDisabledFormValues {
  checkout_disabled: boolean;
  checkout_disabled_message: string;
}

/** Its own target/button, deliberately separate from MaintenanceCard
 * above — see this file's own top comment for why. Same shape, same
 * endpoint (updateMaintenanceConfig accepts both sets of fields), own
 * form/dirty-state/submit so toggling one never risks sending the other. */
function CheckoutDisabledCard({ config }: { config: StoreConfig }) {
  const ability = useAppAbility();
  const canUpdate = ability.can("update", "maintenance_config");
  const updateConfig = useUpdateMaintenanceConfig();

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    formState: { isDirty, isSubmitting, dirtyFields },
  } = useForm<CheckoutDisabledFormValues>({
    resolver: zodResolver(checkoutDisabledSchema) as Resolver<CheckoutDisabledFormValues>,
    defaultValues: {
      checkout_disabled: config.checkout_disabled ?? false,
      checkout_disabled_message: config.checkout_disabled_message ?? "",
    },
  });

  const isCheckoutDisabled = watch("checkout_disabled");

  const onSubmit = async (values: CheckoutDisabledFormValues) => {
    // Same dirtyFields fallback as MaintenanceCard above — an empty diff
    // must never be sent.
    let dirty = getDirtyValues(dirtyFields, values);
    if (Object.keys(dirty).length === 0) dirty = values;

    try {
      const saved = await updateConfig.mutateAsync({
        ...(dirty.checkout_disabled !== undefined && {
          checkout_disabled: dirty.checkout_disabled,
        }),
        ...(dirty.checkout_disabled_message !== undefined && {
          checkout_disabled_message: dirty.checkout_disabled_message || undefined,
        }),
      });
      toast.success("Réglage du checkout mis à jour");
      reset({
        checkout_disabled: saved.checkout_disabled ?? false,
        checkout_disabled_message: saved.checkout_disabled_message ?? "",
      });
    } catch (error) {
      toastApiError(error, "Impossible d'enregistrer ce réglage.");
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <h2 className="mb-2 text-h4 text-foreground">Checkout</h2>

        <SettingRow
          title="Désactiver le checkout"
          description="Bloque uniquement la validation de commande. Le reste de la boutique (navigation, panier, favoris) et le backoffice restent normaux."
        >
          <Controller
            control={control}
            name="checkout_disabled"
            render={({ field }) => (
              <Toggle pressed={field.value} onPressedChange={field.onChange} disabled={!canUpdate} />
            )}
          />
        </SettingRow>

        {isCheckoutDisabled && (
          <FormField
            label="Message affiché au client"
            helperText="Affiché à la place du bouton de validation tant que le checkout est désactivé."
            className="pt-2"
          >
            <Textarea
              rows={3}
              placeholder="Les commandes sont momentanément suspendues. Réessayez dans quelques instants."
              disabled={!canUpdate}
              {...register("checkout_disabled_message")}
            />
          </FormField>
        )}
      </div>

      {canUpdate && (
        <div className="flex items-center justify-between">
          <p className="text-body-sm font-medium text-warning">
            {isDirty ? "● Modifications non enregistrées" : ""}
          </p>
          <div className="flex items-center gap-3">
            <Button type="button" variant="secondary" onClick={() => reset()} disabled={!isDirty}>
              Annuler
            </Button>
            <Button type="submit" disabled={!isDirty || isSubmitting}>
              {isSubmitting ? "Enregistrement..." : "Enregistrer les modifications"}
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}

interface ContactFormDisabledFormValues {
  contact_form_disabled: boolean;
  contact_form_disabled_message: string;
}

/** Kill switch for the storefront « Nous contacter » form.
 *
 * That form is necessarily unauthenticated — a prospective customer has
 * no account — so it is the one endpoint on the site that sends an email
 * on behalf of whoever can reach it. Turnstile and the per-address
 * cooldown handle the ordinary case; this is what an admin reaches for
 * when the inbox is being flooded anyway, and it stops the send at the
 * server rather than only hiding the form.
 *
 * Its own card/form/save for the same reason as CheckoutDisabledCard —
 * these switches are independent and flipping one must never carry the
 * other along.
 */
function ContactFormDisabledCard({ config }: { config: StoreConfig }) {
  const ability = useAppAbility();
  const canUpdate = ability.can("update", "maintenance_config");
  const updateConfig = useUpdateMaintenanceConfig();

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    formState: { isDirty, isSubmitting, dirtyFields },
  } = useForm<ContactFormDisabledFormValues>({
    resolver: zodResolver(
      contactFormDisabledSchema,
    ) as Resolver<ContactFormDisabledFormValues>,
    defaultValues: {
      contact_form_disabled: config.contact_form_disabled ?? false,
      contact_form_disabled_message: config.contact_form_disabled_message ?? "",
    },
  });

  const isContactFormDisabled = watch("contact_form_disabled");

  const onSubmit = async (values: ContactFormDisabledFormValues) => {
    // Same dirtyFields fallback as MaintenanceCard above — an empty diff
    // must never be sent.
    let dirty = getDirtyValues(dirtyFields, values);
    if (Object.keys(dirty).length === 0) dirty = values;

    try {
      const saved = await updateConfig.mutateAsync({
        ...(dirty.contact_form_disabled !== undefined && {
          contact_form_disabled: dirty.contact_form_disabled,
        }),
        ...(dirty.contact_form_disabled_message !== undefined && {
          contact_form_disabled_message:
            dirty.contact_form_disabled_message || undefined,
        }),
      });
      toast.success("Réglage du formulaire de contact mis à jour");
      reset({
        contact_form_disabled: saved.contact_form_disabled ?? false,
        contact_form_disabled_message: saved.contact_form_disabled_message ?? "",
      });
    } catch (error) {
      toastApiError(error, "Impossible d’enregistrer ce réglage.");
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <h2 className="mb-2 text-h4 text-foreground">Formulaire de contact</h2>

        <SettingRow
          title="Désactiver le formulaire de contact"
          description="Bloque l’envoi des messages depuis la page « Nous contacter » et masque le formulaire. À utiliser en cas d’abus ou de spam : le reste de la boutique n’est pas affecté, et vos coordonnées restent affichées."
        >
          <Controller
            control={control}
            name="contact_form_disabled"
            render={({ field }) => (
              <Toggle pressed={field.value} onPressedChange={field.onChange} disabled={!canUpdate} />
            )}
          />
        </SettingRow>

        {isContactFormDisabled && (
          <FormField
            label="Message affiché au visiteur"
            helperText="Affiché à la place du formulaire. Indiquez comment vous joindre autrement (téléphone, e-mail)."
            className="pt-2"
          >
            <Textarea
              rows={3}
              placeholder="Le formulaire est momentanément indisponible. Contactez-nous par téléphone ou par e-mail."
              disabled={!canUpdate}
              {...register("contact_form_disabled_message")}
            />
          </FormField>
        )}
      </div>

      {canUpdate && (
        <div className="flex items-center justify-between">
          <p className="text-body-sm font-medium text-warning">
            {isDirty ? "● Modifications non enregistrées" : ""}
          </p>
          <div className="flex items-center gap-3">
            <Button type="button" variant="secondary" onClick={() => reset()} disabled={!isDirty}>
              Annuler
            </Button>
            <Button type="submit" disabled={!isDirty || isSubmitting}>
              {isSubmitting ? "Enregistrement..." : "Enregistrer les modifications"}
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}

interface ChannelSwitchValues {
  sms_notifications_enabled: boolean;
  email_notifications_enabled: boolean;
  push_notifications_enabled: boolean;
}

/** Store-wide send/pause per channel — e.g. to go quiet during a
 * maintenance window or a bad deploy, without touching every domain
 * service that sends. Enforced at the real choke point (EmailWorker/
 * SmsWorker/PushWorker.process), not just here.
 *
 * No Telegram switch here — that integration is 2FA/backoffice-login OTP
 * delivery only (TelegramService.sendOtp), not a notification channel in
 * this sense; pausing it would risk locking admins out of login instead
 * of just pausing customer-facing sends. */
function NotificationChannelSwitches({
  storeConfig,
}: {
  storeConfig: StoreConfig;
}) {
  const ability = useAppAbility();
  const canUpdate = ability.can("update", "notifications_config");
  const updateNotifications = useUpdateNotificationsConfig();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty, isSubmitting },
  } = useForm<ChannelSwitchValues>({
    defaultValues: {
      sms_notifications_enabled: storeConfig.sms_notifications_enabled,
      email_notifications_enabled: storeConfig.email_notifications_enabled,
      push_notifications_enabled: storeConfig.push_notifications_enabled ?? true,
    },
  });

  const onSubmit = async (values: ChannelSwitchValues) => {
    try {
      await updateNotifications.mutateAsync(values);
      toast.success("Canaux de notification mis à jour");
      reset(values);
    } catch (error) {
      toastApiError(error, "Impossible d'enregistrer ces canaux.");
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <p className="pb-4 text-title text-foreground">Canaux d'envoi</p>
        <p className="pb-4 text-body-sm text-foreground-secondary">
          Activez ou désactivez les canaux d'envoi de notifications pour
          l'ensemble du site. Cela n'affecte pas les préférences de notification
          par utilisateur, mais suspend ou rétablit la livraison des messages,
          aux clients comme à l'équipe.
        </p>

        <SettingRow
          title="Notifications par SMS"
          description="Commandes, retours et autres alertes envoyées par SMS aux clients."
        >
          <Controller
            control={control}
            name="sms_notifications_enabled"
            render={({ field }) => (
              <Toggle
                pressed={field.value}
                onPressedChange={field.onChange}
                disabled={!canUpdate}
              />
            )}
          />
        </SettingRow>

        <SettingRow
          title="Notifications par e-mail"
          description="Commandes, retours, avis et autres e-mails non critiques pour la sécurité du compte."
        >
          <Controller
            control={control}
            name="email_notifications_enabled"
            render={({ field }) => (
              <Toggle
                pressed={field.value}
                onPressedChange={field.onChange}
                disabled={!canUpdate}
              />
            )}
          />
        </SettingRow>

        <SettingRow
          title="Notifications push (application staff)"
          description="Alertes envoyées sur l'application mobile de l'équipe, via Expo. Désactiver suspend l'envoi sans déconnecter les appareils enregistrés. Les alertes émises pendant la coupure ne sont pas renvoyées ensuite."
        >
          <Controller
            control={control}
            name="push_notifications_enabled"
            render={({ field }) => (
              <Toggle
                pressed={field.value}
                onPressedChange={field.onChange}
                disabled={!canUpdate}
              />
            )}
          />
        </SettingRow>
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
              {isSubmitting
                ? "Enregistrement..."
                : "Enregistrer les modifications"}
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
