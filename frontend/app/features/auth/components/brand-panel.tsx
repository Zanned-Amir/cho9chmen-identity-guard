import { NavLink } from "react-router";
import { Logo } from "@/components/ui";

interface BrandPanelContent {
  label: string;
  heading: string;
  description: string;
}

const brandContent: Record<string, BrandPanelContent> = {
  login: {
    label: "ESPACE CLIENT",
    heading: "Votre maison,\nà portée de clic.",
    description:
      "Commandes, favoris et adresses * tout votre univers déco, au même endroit.",
  },
  register: {
    label: "CRÉER UN COMPTE",
    heading: "Rejoignez\nCho9chmen.",
    description:
      "Créez votre compte pour suivre vos commandes, retrouver vos favoris et profiter de nos offres du moment.",
  },
  "forgot-password": {
    label: "SÉCURITÉ",
    heading: "Récupérez l'accès\nà votre compte.",
    description:
      "Saisissez votre e-mail : nous vous enverrons un lien de réinitialisation.",
  },
  "reset-password": {
    label: "SÉCURITÉ",
    heading: "Un nouveau\ndépart.",
    description:
      "Choisissez un nouveau mot de passe sécurisé pour votre compte.",
  },
  "reset-link-sent": {
    label: "VÉRIFICATION",
    heading: "Vérifiez\nvos e-mails.",
    description:
      "Un lien de réinitialisation vous attend dans votre boîte mail.",
  },
  "password-changed": {
    label: "C'EST FAIT",
    heading: "Mot de passe\nmis à jour.",
    description:
      "Vous pouvez désormais vous connecter avec votre nouveau mot de passe.",
  },
  "verify-email": {
    label: "BIENVENUE",
    heading: "Plus qu'une\nétape.",
    description: "Confirmez votre adresse e-mail pour activer votre compte.",
  },
  "otp-verification": {
    label: "VÉRIFICATION",
    heading: "Sécurité\nrenforcée.",
    description: "Un code de vérification protège l'accès à votre compte.",
  },

  "auth-success": {
    label: "C'EST FAIT",
    heading: "Action\nréussie.",
    description: "Votre demande a bien été prise en compte.",
  },
};
export function AuthBrandPanel({ pageKey }: { pageKey: string }) {
  const content = brandContent[pageKey] ?? brandContent.login;

  return (
    <aside className="relative hidden flex-[0_0_560px] flex-col justify-between bg-background-inverse p-12 lg:flex xl:flex-[0_0_620px]">
      <NavLink to="/" aria-label="Retour à l'accueil" className="w-fit">
        <Logo variant="lockup" theme="white" />
      </NavLink>

      <div className="space-y-4">
        <span className="text-overline uppercase tracking-widest text-orange-400">
          {content.label}
        </span>

        <h1 className="text-h2 whitespace-pre-line text-white">
          {content.heading}
        </h1>

        <p className="max-w-[420px] text-body-sm text-navy-200">
          {content.description}
        </p>
      </div>
    </aside>
  );
}
