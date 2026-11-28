import { useState } from "react";
import { useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button, Input } from "@/components/ui";
import type { CheckedState } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { FormField } from "@/features/backoffice/components/FormField";
import { FormSection } from "@/features/backoffice/components/Formsection";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { TEAM_ROLE_SUBNAV } from "@/features/backoffice/team-role/navigation";
import { RolePermissionsSection } from "@/features/backoffice/team-role/components/RolePermissionsSection";
import { applyPermissionToggle } from "@/features/backoffice/team-role/permission-catalog";
import { useCreateRole } from "@/features/backoffice/team-role/hooks";

const roleSchema = z.object({
  name: z
    .string()
    .min(2, "L'identifiant est requis.")
    .regex(/^[a-z0-9_]+$/, "Lettres minuscules, chiffres et underscores uniquement."),
  label: z.string().min(2, "Le nom du rôle est requis."),
  description: z.string().optional(),
});

type RoleFormValues = z.infer<typeof roleSchema>;

/**
 * Pure create flow — /backoffice/team/roles/new. Kept separate from
 * RoleDetailsPage.tsx (view/edit of an *existing* role) since a brand new
 * role has no id, no delete action, and always allows saving.
 */
export default function RolesCreatePage() {
  const navigate = useNavigate();
  const createRole = useCreateRole();
  const [permissions, setPermissions] = useState<Set<string>>(new Set());

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RoleFormValues>({
    resolver: zodResolver(roleSchema),
    defaultValues: { name: "", label: "", description: "" },
  });

  const handlePermissionChange = (
    moduleKey: string,
    actionKey: string,
    checked: CheckedState,
  ) => {
    setPermissions((prev) =>
      applyPermissionToggle(prev, moduleKey, actionKey, checked === true),
    );
  };

  const onSubmit = async (values: RoleFormValues) => {
    try {
      const created = await createRole.mutateAsync({
        name: values.name,
        label: values.label,
        description: values.description || null,
        permissions: Array.from(permissions),
      });
      toast.success("Rôle créé");
      navigate(`/backoffice/team/roles/${created.id}`);
    } catch (error) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message ?? "Impossible de créer ce rôle.";
      toast.error(message);
    }
  };

  return (
    <RequirePermission action="create" resource="roles">
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Rôles", to: "/backoffice/team/roles" },
          { label: "Nouveau rôle" },
        ]}
        title="Nouveau rôle"
        subtitle="Configurez les permissions par module."
      />

      <SubNav items={TEAM_ROLE_SUBNAV} />

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8"
      >
        <FormSection
          title="Nom & description"
          description="Donnez un nom clair et une description de ce rôle."
          spacing="compact"
          className="max-w-2xl"
        >
          <FormField
            label="Nom du rôle"
            required
            error={errors.label?.message}
            helperText="Affiché dans la liste des rôles"
          >
            <Input placeholder="ex : Agent support" {...register("label")} />
          </FormField>

          <FormField
            label="Identifiant (slug)"
            required
            error={errors.name?.message}
            helperText="Utilisé en interne, sans espaces"
          >
            <Input placeholder="ex : support_agent" {...register("name")} />
          </FormField>

          <FormField
            label="Description"
            helperText="Visible par les administrateurs"
          >
            <Input
              placeholder="À quoi sert ce rôle ?"
              {...register("description")}
            />
          </FormField>
        </FormSection>

        <RolePermissionsSection
          roleLabel="Nouveau rôle"
          permissions={permissions}
          excludeRoleId={null}
          onPermissionChange={handlePermissionChange}
        />

        <div className="flex items-center gap-3">
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? "Création..." : "Créer le rôle"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate("/backoffice/team/roles")}
          >
            Annuler
          </Button>
        </div>
      </form>
    </RequirePermission>
  );
}
