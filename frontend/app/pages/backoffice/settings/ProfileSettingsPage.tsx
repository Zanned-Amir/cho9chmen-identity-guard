import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { toastApiError } from "@/lib/api-error";
import { Avatar, Button, Input, Spinner } from "@/components/ui";
import { Toggle } from "@/components/ui/toggle";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { FormField } from "@/features/backoffice/components/FormField";
import { FormSection } from "@/features/backoffice/components/Formsection";
import { SettingRow } from "@/features/backoffice/components/SettingRow";
import { useSettingsTabs } from "@/features/backoffice/settings/constants";
import { useModal } from "@/lib/context/ModalContext";
import { getDirtyValues } from "@/lib/forms";
import { ChangePasswordModal } from "@/features/backoffice/settings/components/ChangePasswordModal";
import {
  useDeleteMyAvatar,
  useMe,
  useMySettings,
  useMyAvatar,
  useUpdateMySettings,
  useUpdateProfile,
  useUploadMyAvatar,
} from "@/features/auth/hooks";
import type { Me, MySettings } from "@/features/auth/api";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Resolver } from "react-hook-form";
import { adminProfileSchema } from "@/features/backoffice/settings/pages-schema";

interface ProfileFormValues {
  full_name: string;
  notifications_enabled: boolean;
}

export default function ProfileSettingsPage() {
  const settingsTabs = useSettingsTabs();
  const { data: me, isLoading: meLoading } = useMe();
  const { data: settings, isLoading: settingsLoading } = useMySettings();

  const isLoading = meLoading || settingsLoading;

  return (
    <>
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Paramètres", to: "/backoffice/settings/profile" },
          { label: "Mon profil" },
        ]}
        title="Mon profil"
        subtitle="Gérez vos informations personnelles et préférences."
      />

      <SubNav items={settingsTabs} />

      <div className="px-4 md:px-8 py-5 md:py-8">
        {isLoading || !me || !settings ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : (
          <ProfileSettingsForm me={me} settings={settings} />
        )}
      </div>
    </>
  );
}

function ProfileSettingsForm({ me, settings }: { me: Me; settings: MySettings }) {
  const { openModal, closeModal } = useModal();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: avatar } = useMyAvatar();
  const uploadAvatar = useUploadMyAvatar();
  const deleteAvatar = useDeleteMyAvatar();
  const updateProfile = useUpdateProfile();
  const updateSettings = useUpdateMySettings();

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { isDirty, isSubmitting, dirtyFields },
  } = useForm<ProfileFormValues>({
    // Mirrors the config DTO — see features/backoffice/settings/pages-schema.ts.
    resolver: zodResolver(adminProfileSchema) as Resolver<ProfileFormValues>,
    defaultValues: {
      full_name: me.full_name,
      notifications_enabled: settings.notifications_enabled,
    },
  });

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      await uploadAvatar.mutateAsync(file);
      toast.success("Photo de profil mise à jour");
    } catch (error) {
      toastApiError(error, "Impossible de téléverser cette image.");
    } finally {
      event.target.value = "";
    }
  };

  const handleAvatarDelete = async () => {
    try {
      await deleteAvatar.mutateAsync();
      toast.success("Photo de profil supprimée");
    } catch (error) {
      toastApiError(error, "Impossible de supprimer la photo.");
    }
  };

  const openChangePassword = () => {
    openModal(<ChangePasswordModal onClose={closeModal} />, { size: "sm" });
  };

  const onSubmit = async (values: ProfileFormValues) => {
    // Only what actually changed — split across the two mutations it maps
    // to (own profile vs. own settings), and skip either call entirely if
    // nothing in its slice is dirty.
    // Falls back to the full values if dirtyFields somehow comes back empty
    // despite isDirty being true (the only way Enregistrer was clickable at
    // all) — that mismatch must never turn into a click that saves nothing.
    let dirty = getDirtyValues(dirtyFields, values);
    if (Object.keys(dirty).length === 0) dirty = values;

    try {
      if (dirty.full_name !== undefined) {
        await updateProfile.mutateAsync({ full_name: dirty.full_name });
      }

      if (dirty.notifications_enabled !== undefined) {
        await updateSettings.mutateAsync({
          notifications_enabled: dirty.notifications_enabled,
        });
      }

      toast.success("Profil enregistré");
      reset(values);
    } catch (error) {
      toastApiError(error, "Impossible d'enregistrer le profil.");
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <div className="flex items-center gap-5 rounded-2xl border border-border bg-white p-6">
        <Avatar src={avatar?.url ?? undefined} name={me.full_name} size="lg" className="size-14" />
        <div className="flex flex-1 flex-col gap-1">
          <p className="text-label text-foreground">Photo de profil</p>
          <p className="text-body-sm text-foreground-muted">
            JPG ou PNG, 1 Mo maximum. Recommandé : 400×400 px.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png"
            className="hidden"
            onChange={handleAvatarChange}
          />
          <Button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadAvatar.isPending}
          >
            Téléverser
          </Button>
          {avatar?.url && (
            <Button type="button" variant="secondary" onClick={handleAvatarDelete}>
              Supprimer
            </Button>
          )}
        </div>
      </div>

      <FormSection
        title="Informations personnelles"
        description="Vos coordonnées et identifiants de connexion."
      >
        <FormField
          label="Nom complet"
          required
          helperText="Affiché dans l'espace d'administration."
        >
          <Input {...register("full_name", { required: true })} />
        </FormField>

        <FormField label="Adresse e-mail" helperText="Utilisée pour la connexion.">
          <Input value={me.email} disabled />
        </FormField>

        <FormField label="Mot de passe" helperText="Modifiez-le régulièrement pour plus de sécurité.">
          <button
            type="button"
            onClick={openChangePassword}
            className="flex h-13 w-full items-center rounded-[35px] bg-background-subtle px-4 text-left text-body text-accent"
          >
            Changer le mot de passe
          </button>
        </FormField>
      </FormSection>

      <div className="rounded-2xl border border-border bg-white p-6">
        <h2 className="mb-2 text-h4 text-foreground">Préférences</h2>

        {/* "Langue de l'interface" hidden — no i18n system wired up yet,
         * so the select wouldn't actually change anything. */}

        <SettingRow
          title="Notifications par e-mail"
          description="Recevoir les alertes importantes par e-mail."
        >
          <Controller
            control={control}
            name="notifications_enabled"
            render={({ field }) => (
              <Toggle pressed={field.value} onPressedChange={field.onChange} />
            )}
          />
        </SettingRow>

        {/* "Mode sombre" hidden — no dark theme implemented in the admin
         * yet, so the toggle wouldn't actually change anything. */}
      </div>

      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="secondary" onClick={() => reset()} disabled={!isDirty}>
          Annuler
        </Button>
        <Button type="submit" disabled={!isDirty || isSubmitting}>
          {isSubmitting ? "Enregistrement..." : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}
