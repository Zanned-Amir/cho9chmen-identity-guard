import { useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui";
import { FilterToolbar } from "@/components/ui/filter-tool-bar";
import { Spinner } from "@/components/ui/spinner";
import { ShieldCheck } from "lucide-react";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { TEAM_ROLE_SUBNAV } from "@/features/backoffice/team-role/navigation";
import { useRolesInfinite } from "@/features/backoffice/team-role/hooks";
import { RolesGrid } from "@/features/backoffice/team-role/components/RolesGrid";
import { useAppAbility } from "@/features/auth/AbilityContext";
import type { FilterGroup } from "@/features/backoffice/components/FilterPopover";
import { filterEq } from "@/lib/nestPaginateFilters";
import { RequirePermission } from "@/features/auth/components/RequirePermission";

const ROLE_TYPE_FILTER_GROUP: FilterGroup = {
  key: "is_system",
  label: "Type",
  options: [
    { value: "all", label: "Tous" },
    { value: filterEq("true"), label: "Système" },
    { value: filterEq("false"), label: "Personnalisé" },
  ],
};

function RolesPageContent() {
  const navigate = useNavigate();
  const ability = useAppAbility();
  const canManage = ability.can("update", "roles");
  const canCreate = ability.can("create", "roles");

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useRolesInfinite({ search, limit: 20, filters });
  const roles = data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <>
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Équipe & rôles", to: "/backoffice/team/members" },
          { label: "Rôles" },
        ]}
        title="Rôles & permissions"
        subtitle="Définissez les rôles et leurs autorisations."
        actions={
          canCreate && (
            <div className="flex items-center gap-3">
              <Button
                variant="primary"
                onClick={() => navigate("/backoffice/team/roles/new")}
              >
                + Nouveau rôle
              </Button>
            </div>
          )
        }
      />

      <SubNav items={TEAM_ROLE_SUBNAV} />

      <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8">
        <FilterToolbar
          searchPlaceholder="Que recherchez-vous ?"
          onSearchChange={setSearch}
          filterGroups={[ROLE_TYPE_FILTER_GROUP]}
          filterValues={filters}
          onApplyFilters={setFilters}
        />

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : isError ? (
          <p className="py-16 text-center text-body-sm text-error">
            Impossible de charger les rôles.
          </p>
        ) : roles.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-8 w-8 text-primary" />}
            title="Aucun rôle pour le moment"
            description="Créez des rôles pour définir les autorisations de votre équipe."
            action={
              canCreate
                ? {
                    label: "Nouveau rôle",
                    onClick: () => navigate("/backoffice/team/roles/new"),
                  }
                : undefined
            }
          />
        ) : (
          <RolesGrid
            roles={roles}
            canManage={canManage}
            canCreate={canCreate}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={fetchNextPage}
          />
        )}
      </div>
    </>
  );
}

/** Gated on roles:read — the same resource this page already checks
 * for its own actions. The sidebar hides the section without it, but the
 * route stayed reachable by URL. */
export default function RolesPage() {
  return (
    <RequirePermission action="read" resource="roles">
      <RolesPageContent />
    </RequirePermission>
  );
}
