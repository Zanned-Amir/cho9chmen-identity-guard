import { Link, useNavigate } from "react-router";
import { Building2, ChevronRight, Plus } from "lucide-react";
import { Spinner } from "@/components/ui";
import { useAuthStore } from "@/features/auth/store";
import { useMyOrganizations } from "@/features/org/hooks";
import { useOrgStore } from "@/features/org/store";

/** Pick the company to manage. New companies are requested; our team creates them from the backoffice. */
export default function OrgSelectPage() {
  const navigate = useNavigate();
  const me = useAuthStore((state) => state.me);
  const selectOrganization = useOrgStore((state) => state.selectOrganization);
  const { data, isLoading, isError } = useMyOrganizations();
  const memberships = (data?.data ?? []).filter((m) => m.status === "active");


  const open = (id: number, name: string) => {
    selectOrganization(id, name);
    navigate("/org/overview");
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

      <div className="space-y-2 border-t border-border-subtle pt-5">
        <h2 className="text-label text-foreground">Protéger une autre entreprise</h2>
        <p className="text-body-sm text-foreground-secondary">
          Envoyez une demande : notre équipe crée la console et vous en rend propriétaire.
        </p>
        <Link
          to={`/entreprises/demande?${new URLSearchParams({ email: me?.email ?? "", name: me?.full_name ?? "" })}`}
          className="text-button mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-border-strong px-6 py-3 text-primary hover:bg-background-subtle"
        >
          <Plus className="size-4" aria-hidden />
          Demander une nouvelle entreprise
        </Link>
      </div>
    </div>
  );
}
