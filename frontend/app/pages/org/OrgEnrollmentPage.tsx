import { KeyRound, Laptop, Send, ServerCog, Smartphone } from "lucide-react";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { SectionCard } from "@/components/common/SectionCard";
import { Button } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { useSendEnrollmentCode } from "@/features/org/hooks";
import { useOrgStore } from "@/features/org/store";
import { useMemberCodes } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";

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

/** How employees' browsers and phones join the company's protection: one personal code per member, no shared code. */
export default function OrgEnrollmentPage() {
  const organizationId = useOrgStore((state) => state.organizationId);
  const { data: members = [] } = useMemberCodes(organizationId);
  const sendCode = useSendEnrollmentCode(organizationId);
  const connected = members.filter((m) => m.devices.length > 0).length;

  const onSendAll = async () => {
    try {
      const { sent } = await sendCode.mutateAsync(undefined);
      toast.success(`Code personnel envoyé à ${sent} membre${sent > 1 ? "s" : ""}`);
    } catch (error) {
      toastApiError(error, "Impossible d'envoyer les codes.");
    }
  };

  return (
    <>
      <AdminPageHeader
        title="Inscription des postes"
        subtitle="Chaque employé relie ses navigateurs avec son propre code. Il n'y a pas de code partagé."
      />
      <div className="flex max-w-5xl flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
        <SectionCard
          title="Codes personnels"
          description="Chaque membre reçoit son code par e-mail et dans l'application Android. Il change automatiquement chaque semaine ; les navigateurs déjà connectés restent protégés. Vous choisissez combien de navigateurs chaque membre peut connecter."
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 rounded-xl bg-navy-50 px-4 py-3 text-body-sm text-primary">
              <KeyRound className="size-4" />
              {connected} / {members.length} membres ont au moins un navigateur protégé
            </span>
            <Button type="button" onClick={onSendAll} disabled={sendCode.isPending || members.length === 0}>
              <Send className="size-4" />
              Envoyer à chacun son code
            </Button>
            <Button asChild variant="secondary">
              <Link to="/org/devices">Gérer les appareils</Link>
            </Button>
          </div>
        </SectionCard>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <DeviceCard icon={Laptop} title="Ordinateur (Chrome)">
            <ol className="flex flex-col gap-3">
              <Step n={1}>Installer l'extension Cho9chmen Entreprise.</Step>
              <Step n={2}>Saisir son code personnel (reçu par e-mail ou visible dans l'application Android).</Step>
              <Step n={3}>Le navigateur apparaît dans « Appareils » et applique votre politique.</Step>
            </ol>
          </DeviceCard>

          <DeviceCard icon={Smartphone} title="Téléphone (Android)">
            <ol className="flex flex-col gap-3">
              <Step n={1}>Installer l'application Cho9chmen.</Step>
              <Step n={2}>Se connecter avec son compte : son code personnel s'affiche.</Step>
              <Step n={3}>Recevoir une alerte quand son propre navigateur arrête une fausse page.</Step>
            </ol>
          </DeviceCard>

          <DeviceCard icon={ServerCog} title="Déploiement par l'IT">
            <p className="text-body-sm text-foreground">
              Avec Chrome Enterprise (Google Admin, GPO ou Intune), installez l'extension d'office sur les postes. Chaque
              employé saisit ensuite son propre code : vous savez quels navigateurs sont protégés, sans code commun qui
              pourrait circuler.
            </p>
            <p className="text-caption text-foreground-secondary">
              L'installation forcée demande l'identifiant de l'extension, attribué à sa publication sur le Chrome Web Store.
              Pendant le pilote, notre équipe vous le communique.
            </p>
          </DeviceCard>
        </div>

        <div className="rounded-xl border border-border-subtle bg-background-subtle px-4 py-3 text-body-sm text-foreground-secondary">
          Ce que vos employés doivent savoir : Cho9chmen ne lit jamais ce qu'ils tapent et ne garde aucun historique de
          navigation. Quand leur navigateur arrête une fausse page, l'alerte arrive sur leur téléphone. L'équipe sécurité
          reçoit l'adresse de la fausse page et un nombre de détections, jamais leur nom ni les sites visités.
        </div>
      </div>
    </>
  );
}
