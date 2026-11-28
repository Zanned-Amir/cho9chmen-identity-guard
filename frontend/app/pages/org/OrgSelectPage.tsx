import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, ChevronRight } from "lucide-react";
import { z } from "zod";
import { Button, Input, Spinner } from "@/components/ui";
import { useAuthStore } from "@/features/auth/store";
import { FormField } from "@/features/backoffice/components/FormField";
import { useCreateOrganization, useMyOrganizations } from "@/features/org/hooks";
import { useOrgStore } from "@/features/org/store";
import { toastApiError } from "@/lib/api-error";

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const createSchema = z.object({ name: z.string().trim().min(2, "Le nom est requis.") });

/** Pick the company to manage, or create one (self-serve company signup). */
export default function OrgSelectPage() {
  const navigate = useNavigate();
  const me = useAuthStore((state) => state.me);
  const selectOrganization = useOrgStore((state) => state.selectOrganization);
  const { data, isLoading, isError } = useMyOrganizations();
  const createOrganization = useCreateOrganization();
  const memberships = (data?.data ?? []).filter((m) => m.status === "active");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof createSchema>>({ resolver: zodResolver(createSchema) });

  const open = (id: number, name: string) => {
    selectOrganization(id, name);
    navigate("/org/overview");
  };

  const onCreate = async ({ name }: { name: string }) => {
    try {
      const org = await createOrganization.mutateAsync({ name, slug: slugify(name) });
      open(org.id, org.name);
    } catch (error) {
      toastApiError(error, "Impossible de créer l'entreprise.");
    }
  };

  if (isError) {
    navigate("/org/auth/login", { replace: true });
    return null;
  }

  return (
    <div className="w-full max-w-[480px] space-y-6 rounded-3xl border border-border-subtle bg-background p-6 shadow-[0_20px_50px_rgba(13,40,83,0.08)] md:p-10">
      <div className="space-y-1">
        <h1 className="text-h3 text-foreground">Choisir une entreprise</h1>
        {me && <p className="text-body-sm text-foreground-secondary">Connecté en tant que {me.email}</p>}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : (
        memberships.length > 0 && (
          <ul className="flex flex-col gap-2">
            {memberships.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => open(m.organization.id, m.organization.name)}
                  className="flex w-full items-center gap-3 rounded-xl border border-border px-4 py-3 text-left transition-colors hover:bg-background-subtle"
                >
                  <span className="flex size-10 items-center justify-center rounded-xl bg-primary/5 text-primary">
                    <Building2 className="size-5" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-body font-semibold text-foreground">{m.organization.name}</span>
                    <span className="block text-caption text-foreground-muted">{m.role?.label ?? m.role?.name}</span>
                  </span>
                  <ChevronRight className="size-4 text-foreground-muted" />
                </button>
              </li>
            ))}
          </ul>
        )
      )}

      <form onSubmit={handleSubmit(onCreate)} className="space-y-3 border-t border-border-subtle pt-5">
        <h2 className="text-label text-foreground">Protéger une nouvelle entreprise</h2>
        <FormField label="Nom de l'entreprise" error={errors.name?.message}>
          <Input placeholder="Ma Société SARL" {...register("name")} error={!!errors.name} />
        </FormField>
        <Button type="submit" variant="secondary" className="w-full" disabled={createOrganization.isPending}>
          Créer l'entreprise
        </Button>
      </form>
    </div>
  );
}
