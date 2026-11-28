import { Copy, Laptop, MessageSquareText, RefreshCw, ServerCog, Smartphone } from "lucide-react";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { toast } from "sonner";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, Spinner } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { useOrgStore } from "@/features/org/store";
import { useOrganizationGuardSettings, useRegenerateEnrollmentCode } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";
import { useModal } from "@/lib/context/ModalContext";

const copyText = async (text: string, message: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(message);
  } catch {
    toast.error("Copie impossible : sélectionnez le texte à la main.");
  }
};

const invitationOf = (code: string) =>
  [
    "Bonjour,",
    "",
    "Pour protéger vos mots de passe et codes de connexion contre les fausses pages, installez Cho9chmen Identity Guard :",
    "",
    "• Sur ordinateur (Chrome) : installez l'extension fournie par l'équipe informatique, cliquez sur son icône → « Code entreprise ».",
    "• Sur téléphone Android : ouvrez l'application Cho9chmen → Réglages → « Code entreprise ».",
    "",
    `Saisissez ensuite le code d'inscription : ${code}`,
    "",
    "Cho9chmen ne lit jamais ce que vous tapez et ne garde aucun historique de navigation. L'entreprise ne voit que des chiffres globaux, jamais votre nom.",
  ].join("\n");

const googleAdminPolicyOf = (code: string) => JSON.stringify({ enrollmentCode: { Value: code } }, null, 2);

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy-50 text-label text-primary">{n}</span>
      <span className="text-body-sm text-foreground">{children}</span>
    </li>
  );
}

function DeviceCard({
  icon: Icon,
  title,
  children,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-white p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/5 text-primary">
          <Icon aria-hidden className="size-5" />
        </span>
        <h3 className="text-h4 text-foreground">{title}</h3>
      </div>
      {children}
    </div>
  );
}

/** How employees' browsers and phones join the company's protection. */
export default function OrgEnrollmentPage() {
  const organizationId = useOrgStore((state) => state.organizationId);
  const { data: settings, isLoading } = useOrganizationGuardSettings(organizationId);
  const regenerate = useRegenerateEnrollmentCode(organizationId);
  const { openConfirmModal } = useModal();

  const confirmRegenerate = () =>
    openConfirmModal({
      icon: <RefreshCw className="size-5" />,
      iconVariant: "danger",
      title: "Générer un nouveau code ?",
      description:
        "L'ancien code ne fonctionnera plus pour les nouvelles inscriptions. Les postes déjà inscrits, et la politique Chrome Enterprise si vous l'utilisez, devront recevoir le nouveau code.",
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
        subtitle="Reliez les ordinateurs et téléphones de vos employés à la politique de l'entreprise."
      />
      {isLoading || !settings ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : (
        <div className="flex max-w-5xl flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
          <SectionCard
            title="Code d'inscription"
            description="Un seul code pour toute l'entreprise. Il ne donne accès à aucune donnée : il applique seulement votre politique."
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-xl bg-primary px-5 py-3 font-mono text-h3 tracking-[0.25em] text-white" dir="ltr">
                {settings.enrollment_code}
              </span>
              <Button type="button" onClick={() => copyText(settings.enrollment_code, "Code copié")}>
                <Copy className="size-4" />
                Copier le code
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => copyText(invitationOf(settings.enrollment_code), "Message d'invitation copié")}
              >
                <MessageSquareText className="size-4" />
                Copier le message d'invitation
              </Button>
              <Button type="button" variant="secondary" onClick={confirmRegenerate} disabled={regenerate.isPending}>
                <RefreshCw className="size-4" />
                Nouveau code
              </Button>
            </div>
          </SectionCard>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <DeviceCard icon={Laptop} title="Ordinateur (Chrome)">
              <ol className="flex flex-col gap-3">
                <Step n={1}>Installer l'extension Cho9chmen Identity Guard (fournie par votre équipe informatique pendant le pilote).</Step>
                <Step n={2}>Cliquer sur l'icône Cho9chmen dans la barre de Chrome → champ « Code entreprise ».</Step>
                <Step n={3}>Saisir le code : le poste applique votre politique.</Step>
              </ol>
            </DeviceCard>

            <DeviceCard icon={Smartphone} title="Téléphone (Android)">
              <ol className="flex flex-col gap-3">
                <Step n={1}>Installer l'application Cho9chmen.</Step>
                <Step n={2}>Ouvrir Réglages → « Code entreprise », saisir le code puis « Rejoindre ».</Step>
                <Step n={3}>Installer l'application Cho9chmen sur Android et se connecter avec son compte pour recevoir les alertes.</Step>
              </ol>
            </DeviceCard>

            <DeviceCard icon={ServerCog} title="Déploiement par l'IT">
              <p className="text-body-sm text-foreground">
                Avec Chrome Enterprise (Google Admin, GPO ou Intune), installez l'extension d'office et transmettez le code
                automatiquement : les postes s'inscrivent seuls, sans action des employés.
              </p>
              <div className="flex flex-col gap-2">
                <span className="text-label text-foreground">Politique de l'extension (Google Admin)</span>
                <pre className="overflow-x-auto rounded-xl bg-background-subtle px-3 py-2 font-mono text-caption text-foreground" dir="ltr">
                  {googleAdminPolicyOf(settings.enrollment_code)}
                </pre>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="self-start"
                  onClick={() => copyText(googleAdminPolicyOf(settings.enrollment_code), "Politique copiée")}
                >
                  <Copy className="size-4" />
                  Copier
                </Button>
              </div>
              <p className="text-caption text-foreground-secondary">
                L'installation forcée demande l'identifiant de l'extension, attribué à sa publication sur le Chrome Web Store.
                Pendant le pilote, notre équipe vous le communique.
              </p>
            </DeviceCard>
          </div>

          <div className="rounded-xl border border-border-subtle bg-background-subtle px-4 py-3 text-body-sm text-foreground-secondary">
            Ce que vos employés doivent savoir : Cho9chmen ne lit jamais ce qu'ils tapent, ne garde aucun historique de navigation,
            et la console n'affiche que des chiffres globaux, jamais un nom ni une adresse visitée.
          </div>
        </div>
      )}
    </>
  );
}
