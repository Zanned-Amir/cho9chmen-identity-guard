import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, Input, Spinner, Textarea, Toggle } from "@/components/ui";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { FormField } from "@/features/backoffice/components/FormField";
import { SettingRow } from "@/features/backoffice/components/SettingRow";
import type { ProtectedBrand, ProtectedBrandPayload } from "@/features/shield/api";
import { useCreateProtectedBrand, useProtectedBrand, useUpdateProtectedBrand } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";

const DOMAIN = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/;

const splitList = (value: string) =>
  value
    .split(/[\n,]/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

const brandSchema = z.object({
  name: z.string().trim().min(2, "Le nom est requis."),
  official_domains: z
    .string()
    .refine((value) => splitList(value).length > 0, "Ajoutez au moins un domaine officiel.")
    .refine(
      (value) => splitList(value).every((domain) => DOMAIN.test(domain)),
      "Chaque domaine doit ressembler à banque.com.tn (sans https:// ni chemin).",
    ),
  keywords: z.string(),
  category: z.string(),
  verified: z.boolean(),
  is_demo: z.boolean(),
  is_active: z.boolean(),
});

type BrandFormValues = z.infer<typeof brandSchema>;

const toFormValues = (brand?: ProtectedBrand): BrandFormValues => ({
  name: brand?.name ?? "",
  official_domains: brand?.official_domains.join("\n") ?? "",
  keywords: brand?.keywords.join(", ") ?? "",
  category: brand?.category ?? "",
  verified: brand?.verified ?? false,
  is_demo: brand?.is_demo ?? false,
  is_active: brand?.is_active ?? true,
});

const toPayload = (values: BrandFormValues): ProtectedBrandPayload => ({
  name: values.name.trim(),
  official_domains: splitList(values.official_domains),
  keywords: splitList(values.keywords),
  category: values.category.trim() || undefined,
  verified: values.verified,
  is_demo: values.is_demo,
  is_active: values.is_active,
});

export default function BrandFormPage() {
  const navigate = useNavigate();
  const { brand_id } = useParams();
  const brandId = brand_id ? Number(brand_id) : null;
  const isEdit = brandId != null;
  const canEdit = useAppAbility().can("update", "security");

  const { data: brand, isLoading } = useProtectedBrand(brandId);
  const createBrand = useCreateProtectedBrand();
  const updateBrand = useUpdateProtectedBrand();

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<BrandFormValues>({ resolver: zodResolver(brandSchema), defaultValues: toFormValues() });

  useEffect(() => {
    if (brand) reset(toFormValues(brand));
  }, [brand, reset]);

  const onSubmit = async (values: BrandFormValues) => {
    try {
      if (isEdit && brandId != null) {
        const saved = await updateBrand.mutateAsync({ id: brandId, payload: toPayload(values) });
        reset(toFormValues(saved));
        toast.success("Marque mise à jour");
      } else {
        const created = await createBrand.mutateAsync(toPayload(values));
        toast.success("Marque ajoutée");
        navigate(`/backoffice/shield/brands/${created.id}`, { replace: true });
      }
    } catch (error) {
      toastApiError(error, "Impossible d'enregistrer cette marque.");
    }
  };

  const title = isEdit ? (brand?.name ?? "Marque") : "Nouvelle marque";

  return (
    <RequirePermission action="read" resource="security">
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Marques protégées", to: "/backoffice/shield/brands" },
          { label: title },
        ]}
        title={title}
        subtitle="Le bouclier reste silencieux sur ces domaines et bloque les sites qui imitent la marque ailleurs."
      />

      {isEdit && isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-3xl flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
          <fieldset disabled={!canEdit} className="flex flex-col gap-6">
            <SectionCard title="Identité de la marque">
              <FormField label="Nom" required error={errors.name?.message}>
                <Input {...register("name")} placeholder="BIAT" error={!!errors.name} />
              </FormField>
              <FormField
                label="Domaines officiels"
                required
                helperText="Un domaine par ligne (ou séparés par des virgules). Les sous-domaines sont inclus."
                error={errors.official_domains?.message}
              >
                <Textarea {...register("official_domains")} rows={4} placeholder={"biat.com.tn\nbiatnet.com.tn"} />
              </FormField>
              <FormField
                label="Mots-clés"
                helperText="Mots qui identifient la marque dans une fausse adresse ou un titre de page (4 lettres minimum)."
              >
                <Input {...register("keywords")} placeholder="biat, biatnet" />
              </FormField>
              <FormField label="Catégorie">
                <Input {...register("category")} placeholder="Banque, e-wallet, opérateur, service public…" />
              </FormField>
            </SectionCard>

            <SectionCard title="Statut">
              <SettingRow title="Protégée" description="Les imitations de cette marque sont bloquées.">
                <Controller
                  control={control}
                  name="is_active"
                  render={({ field }) => <Toggle pressed={field.value} onPressedChange={field.onChange} aria-label="Protégée" />}
                />
              </SettingRow>
              <SettingRow title="Vérifiée" description="Domaines confirmés par la marque elle-même ou par notre équipe.">
                <Controller
                  control={control}
                  name="verified"
                  render={({ field }) => <Toggle pressed={field.value} onPressedChange={field.onChange} aria-label="Vérifiée" />}
                />
              </SettingRow>
              <SettingRow title="Marque de démonstration" description="Marque fictive utilisée uniquement pour les démos et les tests.">
                <Controller
                  control={control}
                  name="is_demo"
                  render={({ field }) => <Toggle pressed={field.value} onPressedChange={field.onChange} aria-label="Démo" />}
                />
              </SettingRow>
            </SectionCard>
          </fieldset>

          {canEdit && (
            <div className="flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={() => navigate("/backoffice/shield/brands")}>
                Annuler
              </Button>
              <Button type="submit" disabled={!isDirty || isSubmitting}>
                {isEdit ? "Enregistrer" : "Ajouter la marque"}
              </Button>
            </div>
          )}
        </form>
      )}
    </RequirePermission>
  );
}
