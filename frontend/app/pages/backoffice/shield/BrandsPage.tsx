import { useState } from "react";
import { useNavigate } from "react-router";
import { BadgeCheck, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { Badge, Button, Pagination, SearchField, Spinner, StatusPill } from "@/components/ui";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { DataTable, type Column } from "@/features/backoffice/components/DataTable";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import type { ProtectedBrand } from "@/features/shield/api";
import { useDeleteProtectedBrand, useProtectedBrands } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";
import { useModal } from "@/lib/context/ModalContext";
import { useDebounce } from "@/lib/hooks/useDebounce";

/**
 * Registry of protected brands: the official domains the guard trusts and
 * the brands whose lookalikes it blocks.
 */
export default function BrandsPage() {
  const navigate = useNavigate();
  const ability = useAppAbility();
  const canEdit = ability.can("update", "security");
  const canDelete = ability.can("manage", "security");
  const { openConfirmModal } = useModal();
  const deleteBrand = useDeleteProtectedBrand();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const { data, isLoading } = useProtectedBrands({ page, limit: 25, search: debouncedSearch });
  const brands = data?.data ?? [];
  const totalPages = data?.meta.totalPages ?? 1;

  const openBrand = (brand: ProtectedBrand) => navigate(`/backoffice/shield/brands/${brand.id}`);

  const handleDelete = (brand: ProtectedBrand) =>
    openConfirmModal({
      icon: <Trash2 className="size-5" />,
      iconVariant: "danger",
      title: "Retirer cette marque ?",
      description: `« ${brand.name} » ne sera plus protégée : les sites qui l'imitent ne seront plus reconnus comme tels.`,
      confirmLabel: "Retirer",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await deleteBrand.mutateAsync(brand.id);
          toast.success("Marque retirée");
        } catch (error) {
          toastApiError(error, "Impossible de retirer cette marque.");
        }
      },
    });

  const columns: Column<ProtectedBrand>[] = [
    {
      key: "name",
      header: "Marque",
      width: "28%",
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="text-body-sm font-semibold text-foreground">{row.name}</span>
          {row.verified && <BadgeCheck className="size-4 text-info" aria-label="Vérifiée" />}
          {row.is_demo && (
            <Badge size="sm" tone="neutral">
              DÉMO
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: "domains",
      header: "Domaines officiels",
      width: "34%",
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.official_domains.map((domain) => (
            <span key={domain} className="rounded-md bg-background-subtle px-2 py-0.5 font-mono text-caption text-foreground-secondary">
              {domain}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: "keywords",
      header: "Mots-clés",
      width: "22%",
      render: (row) => (
        <span className="text-body-sm text-foreground-secondary">{row.keywords.join(", ") || "—"}</span>
      ),
    },
    {
      key: "status",
      header: "État",
      width: "16%",
      render: (row) => (
        <StatusPill tone={row.is_active ? "success" : "neutral"}>{row.is_active ? "Protégée" : "Inactive"}</StatusPill>
      ),
    },
  ];

  return (
    <RequirePermission action="read" resource="security">
      <AdminPageHeader
        breadcrumbs={[{ label: "Tableau de bord", to: "/backoffice/overview/dashboard" }, { label: "Marques protégées" }]}
        title="Marques protégées"
        subtitle="Les domaines officiels que le bouclier reconnaît. Tout site qui imite ces marques ailleurs est bloqué."
        actions={
          canEdit ? (
            <Button onClick={() => navigate("/backoffice/shield/brands/new")}>
              <Plus className="size-4" />
              Nouvelle marque
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
        <SearchField
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Rechercher une marque…"
          className="max-w-sm"
        />

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : brands.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="size-7 text-primary" />}
            title="Aucune marque"
            description="Ajoutez une banque, un opérateur ou un service public avec ses domaines officiels."
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={brands}
              getRowId={(row) => String(row.id)}
              selectable={false}
              pageSize={25}
              onRowClick={openBrand}
              actions={
                canEdit
                  ? (row) => (
                      <DropdownActionMenu
                        actions={[
                          { label: "Modifier", icon: <Pencil className="size-4" />, onClick: () => openBrand(row) },
                          ...(canDelete
                            ? [
                                {
                                  label: "Retirer",
                                  icon: <Trash2 className="size-4" />,
                                  destructive: true,
                                  onClick: () => handleDelete(row),
                                },
                              ]
                            : []),
                        ]}
                      />
                    )
                  : undefined
              }
            />
            {totalPages > 1 && (
              <div className="flex justify-end">
                <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
              </div>
            )}
          </>
        )}
      </div>
    </RequirePermission>
  );
}
