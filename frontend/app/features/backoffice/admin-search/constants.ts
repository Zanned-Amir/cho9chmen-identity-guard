import {
  BadgeCheck,
  BarChart3,
  Bell,
  Building2,
  KeyRound,
  LayoutGrid,
  MessageSquareWarning,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/**
 * Everywhere the search (Ctrl/⌘ K) can take you, per console.
 * Hand-written rather than derived from routes.ts: a route doesn't know what someone
 * would call it or which permission opens it. Each backoffice entry carries the same
 * CASL grant its page requires, so the search never offers a page that answers 403.
 */
export interface AdminSearchEntry {
  label: string;
  to: string;
  /** Group heading in the results, and part of what a query matches. */
  section: string;
  /** Other words someone might type for it. */
  keywords?: string[];
  /** Same shape the sidebar uses. An array means any one of them opens it. */
  permission?: { action: string; resource: string | string[] };
  /** Creates something, rather than going somewhere to look at it. */
  isAction?: boolean;
}

export type AdminSearchArea = "backoffice" | "org";

const SECURITY_READ = { action: "read", resource: "security" };
const SECURITY_UPDATE = { action: "update", resource: "security" };

const BACKOFFICE_ENTRIES: AdminSearchEntry[] = [
  { label: "Tableau de bord", to: "/backoffice/overview/dashboard", section: "Vue d'ensemble", keywords: ["dashboard", "accueil", "statistiques", "compteurs"], permission: SECURITY_READ },
  { label: "Notifications", to: "/backoffice/notifications", section: "Vue d'ensemble", keywords: ["alertes", "messages", "cloche"] },
  { label: "Marques protégées", to: "/backoffice/shield/brands", section: "Bouclier", keywords: ["registre", "brands", "banques", "domaines officiels"], permission: SECURITY_READ },
  { label: "Nouvelle marque", to: "/backoffice/shield/brands/new", section: "Bouclier", keywords: ["ajouter marque", "banque", "registre"], permission: SECURITY_UPDATE, isAction: true },
  { label: "Politique du bouclier", to: "/backoffice/shield/policy", section: "Bouclier", keywords: ["seuils", "ia", "modèle", "haiku", "opus", "policy"], permission: SECURITY_READ },
  { label: "Entreprises", to: "/backoffice/shield/companies", section: "Bouclier", keywords: ["organisations", "domaines à vérifier", "approuver", "companies"], permission: SECURITY_READ },
  { label: "Rapports mensuels", to: "/backoffice/shield/reports", section: "Bouclier", keywords: ["kpi", "mensuel", "statistiques", "indicateurs", "export", "csv"], permission: SECURITY_READ },
  { label: "Tarifs entreprise", to: "/backoffice/shield/pricing", section: "Bouclier", keywords: ["prix", "pricing", "tranches", "réductions", "estimateur", "tva"], permission: SECURITY_READ },
  { label: "Signalements d'erreur", to: "/backoffice/shield/feedback", section: "Bouclier", keywords: ["feedback", "page fausse", "c'est une erreur", "signaler"], permission: SECURITY_READ },
  { label: "Membres de l'équipe", to: "/backoffice/team/members", section: "Équipe et rôles", keywords: ["staff", "utilisateurs", "admins"], permission: { action: "read", resource: "users" } },
  { label: "Rôles", to: "/backoffice/team/roles", section: "Équipe et rôles", keywords: ["permissions", "accès"], permission: { action: "read", resource: "roles" } },
  { label: "Sessions", to: "/backoffice/team/sessions", section: "Équipe et rôles", keywords: ["connexions", "appareils"], permission: { action: "read", resource: "users" } },
  { label: "Profil", to: "/backoffice/settings/profile", section: "Paramètres", keywords: ["mon compte", "nom", "avatar"] },
  { label: "Sécurité", to: "/backoffice/settings/security", section: "Paramètres", keywords: ["2fa", "mot de passe", "turnstile", "captcha"] },
];

const ORG_ENTRIES: AdminSearchEntry[] = [
  { label: "Vue d'ensemble", to: "/org/overview", section: "Entreprise", keywords: ["dashboard", "statistiques", "imitations", "mise en place"] },
  { label: "Notifications", to: "/org/notifications", section: "Entreprise", keywords: ["alertes", "messages", "cloche"] },
  { label: "Pages de connexion", to: "/org/protection?tab=domains", section: "Protection", keywords: ["webmail", "vpn", "erp", "domaines officiels"] },
  { label: "Sites interdits et de confiance", to: "/org/protection?tab=rules", section: "Protection", keywords: ["règles", "bloquer", "interdire", "liste blanche", "liste noire"] },
  { label: "Comportement du bouclier", to: "/org/protection?tab=behaviour", section: "Protection", keywords: ["bloquer", "avertir", "continuer quand même", "langue"] },
  { label: "Alertes de l'équipe sécurité", to: "/org/protection?tab=alerts", section: "Protection", keywords: ["email", "slack", "teams", "webhook"] },
  { label: "Clé IA", to: "/org/protection?tab=ai", section: "Protection", keywords: ["anthropic", "claude", "api key"] },
  { label: "Inscription des postes", to: "/org/enrollment", section: "Déploiement", keywords: ["code", "extension", "android", "chrome enterprise", "intune"] },
  { label: "Membres", to: "/org/members", section: "Déploiement", keywords: ["administrateurs", "équipe", "accès"] },
  { label: "Rapports", to: "/org/insights", section: "Entreprise", keywords: ["kpi", "mensuel", "statistiques", "indicateurs", "export"] },
  { label: "Appareils", to: "/org/devices", section: "Déploiement", keywords: ["navigateurs", "postes", "code personnel", "limite", "déconnecter"] },
];

export const ADMIN_SEARCH_ENTRIES: Record<AdminSearchArea, AdminSearchEntry[]> = {
  backoffice: BACKOFFICE_ENTRIES,
  org: ORG_ENTRIES,
};

export const ADMIN_SEARCH_SECTION_ICONS: Record<string, LucideIcon> = {
  "Vue d'ensemble": LayoutGrid,
  Bouclier: ShieldCheck,
  "Équipe et rôles": UserCog,
  Paramètres: Settings,
  Entreprise: Building2,
  Protection: SlidersHorizontal,
  Déploiement: KeyRound,
  Notifications: Bell,
  Signalements: MessageSquareWarning,
  Marques: BadgeCheck,
  Membres: Users,
};

export const ADMIN_SEARCH_FALLBACK_ICON: LucideIcon = BarChart3;

/** Shown before anything is typed. */
export const ADMIN_SEARCH_SUGGESTIONS: Record<AdminSearchArea, string[]> = {
  backoffice: [
    "/backoffice/shield/companies",
    "/backoffice/shield/feedback",
    "/backoffice/shield/brands",
    "/backoffice/shield/policy",
    "/backoffice/overview/dashboard",
  ],
  org: ["/org/overview", "/org/protection?tab=rules", "/org/protection?tab=alerts", "/org/enrollment"],
};
