import { Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, Spinner } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { useOrgStore } from "@/features/org/store";
import { useOrganizationGuardSettings, useRegenerateEnrollmentCode } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";
import { useModal } from "@/lib/context/ModalContext";

/** How employees' browsers join the company's protection. */
export default function OrgEnrollmentPage() {
  const organizationId = useOrgStore((state) => state.organizationId);
  const { data: settings, isLoading } = useOrganizationGuardSettings(organizationId);
  const regenerate = useRegenerateEnrollmentCode(organizationId);
  const { openConfirmModal } = useModal();

  const copyCode = async () => {
    if (!settings) return;
    await navigator.clipboard.writeText(settings.enrollment_code);
    toast.success("Code copié");
  };

  const confirmRegenerate = () =>
    openConfirmModal({
      icon: <RefreshCw className="size-5" />,
      iconVariant: "danger",
      title: "Générer un nouveau code ?",
      description: "L'ancien code ne fonctionnera plus pour les nouvelles inscriptions. Les postes déjà inscrits devront saisir le nouveau code.",
      confirmLabel: "Générer",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await regenerate.mutateAsync();
          toast.success("Nouveau code généré");
        } catch (error) {
          toastApiError(error, "Impossible de générer un nouveau code.");
        }
      },
    });

  return (
    <>
      <AdminPageHeader
        title="Inscription des postes"
        subtitle="Reliez l'extension Cho9chmen de vos employés à la politique de l'entreprise."
      />
      {isLoading || !settings ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : (
        <div className="flex max-w-3xl flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
          <SectionCard title="Code d'inscription">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-xl bg-primary px-5 py-3 font-mono text-h3 tracking-[0.25em] text-white">
                {settings.enrollment_code}
              </span>
              <Button type="button" variant="secondary" onClick={copyCode}>
                <Copy className="size-4" />
                Copier
              </Button>
              <Button type="button" variant="secondary" onClick={confirmRegenerate} disabled={regenerate.isPending}>
                <RefreshCw className="size-4" />
                Nouveau code
              </Button>
            </div>
          </SectionCard>

          <SectionCard title="Comment inscrire un poste">
            <ol className="flex list-decimal flex-col gap-2 pl-5 text-body text-foreground">
              <li>Installer l'extension Cho9chmen Identity Guard dans Chrome.</li>
              <li>Ouvrir l'extension → « Entreprise » → saisir le code ci-dessus.</li>
              <li>Le poste applique alors la politique de l'entreprise et protège ses pages de connexion.</li>
            </ol>
            <p className="text-body-sm text-foreground-secondary">
              À grande échelle, l'extension peut être installée et configurée automatiquement via les politiques Chrome Enterprise.
            </p>
          </SectionCard>
        </div>
      )}
    </>
  );
}
