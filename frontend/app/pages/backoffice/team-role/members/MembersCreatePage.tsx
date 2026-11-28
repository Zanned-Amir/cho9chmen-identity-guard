import { useNavigate } from "react-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button, Input, PhoneInput, Select } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { FormField } from "@/features/backoffice/components/FormField";
import { FormSection } from "@/features/backoffice/components/Formsection";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { TEAM_ROLE_SUBNAV } from "@/features/backoffice/team-role/navigation";
import { useRoles, useInviteMember } from "@/features/backoffice/team-role/hooks";
import { useEmailAvailability } from "@/features/backoffice/team-role/hooks";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { getMaxRoleLevel } from "@/features/backoffice/team-role/utils";
import { useAuthStore } from "@/features/auth/store";

const inviteSchema = z.object({
  full_name: z.string().min(2, "Le nom est requis."),
  email: z.email("Adresse e-mail invalide."),
  phone_number: z.string().optional(),
  role_id: z.string().min(1, "Sélectionnez un rôle."),
});

type InviteFormValues = z.infer<typeof inviteSchema>;

export default function MembersCreatePage() {
  const navigate = useNavigate();
  const { data: rolesPage } = useRoles({ limit: 100 });
  const inviteMember = useInviteMember();

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InviteFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { full_name: "", email: "", phone_number: "", role_id: "" },
  });

  const roleId = watch("role_id");

  // Checked as the address is typed rather than on submit: an invitation
  // refused after the fact means filling the form again, and the person
  // filling it usually wants the account that already exists. Covers
  // customer accounts too, since inviteBackoffice refuses the address
  // whichever side of the app already holds it.
  const emailValue = watch("email");
  const debouncedEmail = useDebounce(emailValue?.trim() ?? "", 400);
  const { account: existingAccount, isFetching: isCheckingEmail } =
    useEmailAvailability(debouncedEmail);
  const me = useAuthStore((state) => state.me);
  const actorMaxLevel = getMaxRoleLevel(me?.roles);
  // Never offer a role the backend would reject anyway — inviteBackoffice
  // rejects any role at or above the inviting admin's own level (privilege
  // escalation guard). See users.service.ts's inviteBackoffice.
  const roles = (rolesPage?.data ?? []).filter(
    (role) => role.level < actorMaxLevel,
  );

  const onSubmit = async (values: InviteFormValues) => {
    try {
      await inviteMember.mutateAsync({
        full_name: values.full_name,
        email: values.email,
        phone_number: values.phone_number || undefined,
        roles: [Number(values.role_id)],
      });
      toast.success("Invitation envoyée");
      navigate("/backoffice/team/members");
    } catch (error) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message ?? "Impossible d'envoyer l'invitation.";
      setError("root", { message });
    }
  };

  return (
    <RequirePermission action="create" resource="users">
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Équipe & rôles", to: "/backoffice/team/members" },
          { label: "Inviter un membre" },
        ]}
        title="Inviter un membre"
        subtitle="Invitez un nouveau membre et attribuez-lui un rôle."
      />

      <SubNav items={TEAM_ROLE_SUBNAV} />

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="mx-auto flex max-w-2xl flex-col gap-6 px-4 md:px-8 py-5 md:py-8"
      >
        {errors.root?.message && (
          <div className="rounded-lg bg-red-50 px-4 py-3">
            <p className="text-body-sm text-error">{errors.root.message}</p>
          </div>
        )}

        <FormSection
          title="Informations du membre"
          description="Ces informations seront utilisées pour créer le compte et envoyer l'invitation."
        >
          <FormField
            label="Nom complet"
            required
            error={errors.full_name?.message}
          >
            <Input placeholder="Ex : Yasmine Khelifi" {...register("full_name")} />
          </FormField>

          <FormField
            label="Adresse e-mail"
            required
            error={
              errors.email?.message ??
              (existingAccount
                ? existingAccount.is_internal
                  ? `${existingAccount.full_name} utilise déjà cette adresse.`
                  : `Cette adresse est celle d'un compte client (${existingAccount.full_name}).`
                : undefined)
            }
            helperText={
              isCheckingEmail ? "Vérification de l'adresse…" : undefined
            }
          >
            <Input
              type="email"
              placeholder="prenom.nom@cho9chmen.tech"
              {...register("email")}
            />
            {existingAccount && !existingAccount.is_deleted && (
              <button
                type="button"
                onClick={() =>
                  navigate(
                    existingAccount.is_internal
                      ? `/backoffice/team/members/${existingAccount.id}`
                      : `/backoffice/customers/${existingAccount.id}`,
                  )
                }
                className="mt-1.5 text-body-sm font-semibold text-accent hover:text-accent-hover"
              >
                {existingAccount.is_internal
                  ? "Ouvrir la fiche de ce membre"
                  : "Ouvrir la fiche de ce client"}
              </button>
            )}
          </FormField>

          <FormField label="Téléphone" helperText="Optionnel">
            <Controller
              control={control}
              name="phone_number"
              render={({ field }) => (
                <PhoneInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} />
              )}
            />
          </FormField>

          <FormField
            label="Rôle"
            required
            error={errors.role_id?.message}
            helperText={
              roles.length === 0
                ? "Aucun rôle disponible. Vous ne pouvez attribuer que des rôles en dessous du vôtre."
                : undefined
            }
          >
            <Select
              value={roleId}
              disabled={roles.length === 0}
              onChange={(value) =>
                setValue("role_id", value, { shouldValidate: true })
              }
            >
              {roles.map((role) => (
                <option key={role.id} value={String(role.id)}>
                  {role.label ?? role.name}
                </option>
              ))}
            </Select>
          </FormField>
        </FormSection>

        <div className="flex items-center gap-3">
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || Boolean(existingAccount)}
          >
            {isSubmitting ? "Envoi..." : "+ Inviter un membre"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate("/backoffice/team/members")}
          >
            Annuler
          </Button>
        </div>
      </form>
    </RequirePermission>
  );
}
