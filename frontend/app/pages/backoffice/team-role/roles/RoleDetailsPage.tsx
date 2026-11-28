import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { toastApiError } from "@/lib/api-error";
import { Copy, Trash2 } from "lucide-react";
import { Button, Input, Label, Spinner } from "@/components/ui";
import type { CheckedState } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import { FormField } from "@/features/backoffice/components/FormField";
import { FormSection } from "@/features/backoffice/components/Formsection";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { TEAM_ROLE_SUBNAV } from "@/features/backoffice/team-role/navigation";
import { useModal } from "@/lib/context/ModalContext";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { RolePermissionsSection } from "@/features/backoffice/team-role/components/RolePermissionsSection";
import { DeleteRoleModal } from "@/features/backoffice/team-role/components/DeleteRoleModal";
import { applyPermissionToggle } from "@/features/backoffice/team-role/permission-catalog";
import {
  useRole,
  useRoles,
  useCreateRole,
  useUpdateRole,
  useDeleteRole,
} from "@/features/backoffice/team-role/hooks";
import type { Role } from "@/features/backoffice/team-role/api";
import { RequirePermission } from "@/features/auth/components/RequirePermission";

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
 * View/edit for an *existing* role — /backoffice/team/roles/:role_id.
 * Loads read-only by default (matches Figma's "Rôle : Gérant" — static
 * text + a read-only permission matrix compared against every other role),
 * and "Modifier le rôle" flips the same page into an editable form in
 * place, matching the Éditeur de rôle frame — no separate route for it.
 */
function RoleDetailsPageContent() {
  const { role_id } = useParams();
  const roleId = role_id ? Number(role_id) : null;
  const { data: role, isLoading } = useRole(roleId);

  if (isLoading || !role) {
    return (
      <div className="flex justify-center py-24">
        <Spinner />
      </div>
    );
  }

  return <RoleDetails key={role.id} role={role} />;
}

function RoleDetails({ role }: { role: Role }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { openModal, closeModal } = useModal();
  const ability = useAppAbility();
  const canEdit = ability.can("update", "roles");
  const canDelete = ability.can("delete", "roles");
  const canCreate = ability.can("create", "roles");

  const updateRole = useUpdateRole();
  const deleteRole = useDeleteRole();
  const createRole = useCreateRole();
  const { data: allRolesPage } = useRoles({ limit: 100 });

  // Deep-linkable — RoleCard's "Modifier" goes straight to
  // `?edit=1` so clicking it lands in edit mode without an extra click.
  const [isEditing, setIsEditing] = useState(() => searchParams.get("edit") === "1");
  const [permissions, setPermissions] = useState<Set<string>>(
    () => new Set(role.permissions ?? []),
  );
  const originalPermissions = useMemo(
    () => new Set(role.permissions ?? []),
    [role],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<RoleFormValues>({
    resolver: zodResolver(roleSchema),
    defaultValues: {
      name: role.name,
      label: role.label ?? "",
      description: role.description ?? "",
    },
  });

  const roleLabel = role.label || role.name;

  const permissionsChanged =
    permissions.size !== originalPermissions.size ||
    Array.from(permissions).some((p) => !originalPermissions.has(p));
  const hasChanges = isDirty || permissionsChanged;

  const handlePermissionChange = (
    moduleKey: string,
    actionKey: string,
    checked: CheckedState,
  ) => {
    setPermissions((prev) =>
      applyPermissionToggle(prev, moduleKey, actionKey, checked === true),
    );
  };

  const startEditing = () => {
    setIsEditing(true);
    setSearchParams({ edit: "1" }, { replace: true });
  };

  const handleCancelEdit = () => {
    reset();
    setPermissions(new Set(role.permissions ?? []));
    setIsEditing(false);
    setSearchParams({}, { replace: true });
  };

  const onSubmit = async (values: RoleFormValues) => {
    try {
      await updateRole.mutateAsync({
        id: role.id,
        payload: {
          name: values.name,
          label: values.label,
          description: values.description || null,
          permissions: Array.from(permissions),
        },
      });
      toast.success("Rôle mis à jour");
      setIsEditing(false);
      setSearchParams({}, { replace: true });
    } catch (error) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message ?? "Impossible d'enregistrer ce rôle.";
      toast.error(message);
    }
  };

  const handleDuplicate = async () => {
    try {
      const created = await createRole.mutateAsync({
        name: `${role.name}-copie-${Date.now().toString(36)}`,
        label: `${role.label ?? role.name} (copie)`,
        description: role.description,
        permissions: role.permissions,
        scopes: role.scopes,
      });
      toast.success("Rôle dupliqué");
      // Straight into edit mode on the copy — the whole point of
      // duplicating is to tweak it, not to stare at a read-only clone.
      navigate(`/backoffice/team/roles/${created.id}?edit=1`);
    } catch (error) {
      toastApiError(error, "Impossible de dupliquer ce rôle.");
    }
  };

  const handleDelete = () => {
    const otherRoles = (allRolesPage?.data ?? []).filter((r) => r.id !== role.id);
    openModal(
      <DeleteRoleModal
        role={role}
        otherRoles={otherRoles}
        onCancel={closeModal}
        onConfirm={async (replacementRoleId) => {
          try {
            await deleteRole.mutateAsync({
              id: role.id,
              replacement_role_id: replacementRoleId,
            });
            toast.success("Rôle supprimé");
            closeModal();
            navigate("/backoffice/team/roles");
          } catch (error) {
            toastApiError(error, "Impossible de supprimer ce rôle.");
          }
        }}
      />,
      { size: "sm", bare: true },
    );
  };

  return (
    <>
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Rôles", to: "/backoffice/team/roles" },
          { label: `Rôle : ${roleLabel}` },
        ]}
        title={`Rôle : ${roleLabel}`}
        subtitle="Configurez les permissions par module."
        actions={
          (canCreate || (canDelete && !role.is_system)) && (
            <DropdownActionMenu
              actions={[
                ...(canCreate
                  ? [
                      {
                        label: "Dupliquer",
                        icon: <Copy className="size-4" />,
                        onClick: handleDuplicate,
                      },
                    ]
                  : []),
                ...(canCreate && canDelete && !role.is_system
                  ? [{ type: "divider" as const }]
                  : []),
                ...(canDelete && !role.is_system
                  ? [
                      {
                        label: "Supprimer",
                        icon: <Trash2 className="size-4" />,
                        destructive: true,
                        onClick: handleDelete,
                      },
                    ]
                  : []),
              ]}
            />
          )
        }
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
          {isEditing ? (
            <>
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
                <Input disabled {...register("name")} />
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
            </>
          ) : (
            <>
              <ReadOnlyField
                label="Nom du rôle"
                value={roleLabel}
                helperText="Affiché dans la liste des rôles"
              />
              <ReadOnlyField
                label="Identifiant (slug)"
                value={role.name}
                helperText="Utilisé en interne, sans espaces"
              />
              <ReadOnlyField
                label="Description"
                value={role.description || "Aucune description"}
                helperText="Visible par les administrateurs"
              />
            </>
          )}
        </FormSection>

        <RolePermissionsSection
          roleLabel={roleLabel}
          permissions={permissions}
          excludeRoleId={role.id}
          onPermissionChange={isEditing ? handlePermissionChange : undefined}
        />

        <div className="flex items-center gap-3">
          {isEditing ? (
            <>
              <Button
                type="submit"
                variant="primary"
                disabled={isSubmitting || !hasChanges}
              >
                {isSubmitting ? "Enregistrement..." : "Enregistrer le rôle"}
              </Button>
              <Button type="button" variant="secondary" onClick={handleCancelEdit}>
                Annuler
              </Button>
            </>
          ) : (
            canEdit && (
              <Button type="button" variant="primary" onClick={startEditing}>
                Modifier le rôle
              </Button>
            )
          )}
        </div>
      </form>
    </>
  );
}

function ReadOnlyField({
  label,
  value,
  helperText,
}: {
  label: string;
  value: string;
  helperText: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <p className="text-body text-foreground">{value}</p>
      <p className="text-caption text-foreground-muted">{helperText}</p>
    </div>
  );
}

/** Gated on roles:read — the same resource this page already checks
 * for its own actions. The sidebar hides the section without it, but the
 * route stayed reachable by URL. */
export default function RoleDetailsPage() {
  return (
    <RequirePermission action="read" resource="roles">
      <RoleDetailsPageContent />
    </RequirePermission>
  );
}
