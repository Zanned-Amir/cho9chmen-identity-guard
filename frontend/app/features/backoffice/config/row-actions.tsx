import {
  Eye,
  Edit2,
  Printer,
  XCircle,
  CheckCircle,
  DollarSign,
  Mail,
  Trash2,
  UserCog,
  Plus,
  Copy,
  Package,
  Clock,
  Slash,
  BarChart2,
  RotateCw,
  Maximize2,
  GripVertical,
  Link2,
  MessageSquare,
} from "lucide-react";
import type { ActionItem } from "../components/DropDownActionsMenu";

const divider: ActionItem = { type: "divider" };

export const rowActionsConfig: Record<string, ActionItem[]> = {
  commandes: [
    { label: "Voir la commande", icon: <Eye className="w-4 h-4" /> },
    { label: "Modifier la commande", icon: <Edit2 className="w-4 h-4" /> },
    {
      label: "Imprimer le bon de livraison",
      icon: <Printer className="w-4 h-4" />,
    },
    divider,
    {
      label: "Annuler la commande",
      icon: <XCircle className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <XCircle className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Annuler la commande",
        description:
          "Cette commande sera annulée immédiatement. Cette action peut avoir un impact sur le client et le stock.",
        confirmLabel: "Annuler la commande",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Annuler la commande");
      },
    },
  ],

  retours: [
    { label: "Traiter le retour", icon: <CheckCircle className="w-4 h-4" /> },
    { label: "Voir la commande", icon: <Eye className="w-4 h-4" /> },
    {
      label: "Rembourser",
      icon: <DollarSign className="w-4 h-4" />,
      confirm: {
        icon: <DollarSign className="w-5 h-5" />,
        iconVariant: "warning",
        title: "Confirmer le remboursement",
        description:
          "Le remboursement sera lancé immédiatement pour cette commande.",
        confirmLabel: "Rembourser",
        confirmVariant: "primary",
      },
      onClick: async () => {
        console.log("Rembourser");
      },
    },
    divider,
    {
      label: "Rejeter le retour",
      icon: <XCircle className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <XCircle className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Rejeter le retour",
        description:
          "Le retour sera rejeté. Le client ne pourra pas poursuivre cette demande.",
        confirmLabel: "Rejeter",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Rejeter le retour");
      },
    },
  ],

  paniersAbandonnes: [
    { label: "Voir le panier", icon: <Eye className="w-4 h-4" /> },
    { label: "Relancer par e-mail", icon: <Mail className="w-4 h-4" /> },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer le panier abandonné",
        description: "Ce panier abandonné sera supprimé définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer panier abandonné");
      },
    },
  ],

  clients: [
    { label: "Voir la fiche", icon: <Eye className="w-4 h-4" /> },
    { label: "Modifier", icon: <UserCog className="w-4 h-4" /> },
    { label: "Nouvelle commande", icon: <Plus className="w-4 h-4" /> },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer le client",
        description: "Ce client sera supprimé définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer client");
      },
    },
  ],

  segments: [
    { label: "Voir les clients", icon: <Eye className="w-4 h-4" /> },
    { label: "Modifier", icon: <Edit2 className="w-4 h-4" /> },
    { label: "Dupliquer", icon: <Copy className="w-4 h-4" /> },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer le segment",
        description: "Ce segment sera supprimé définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer segment");
      },
    },
  ],

  produits: [
    { label: "Voir", icon: <Eye className="w-4 h-4" /> },
    { label: "Modifier", icon: <Edit2 className="w-4 h-4" /> },
    { label: "Dupliquer", icon: <Copy className="w-4 h-4" /> },
    { label: "Ajuster le stock", icon: <Package className="w-4 h-4" /> },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer le produit",
        description:
          "Ce produit sera supprimé définitivement de votre catalogue.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer produit");
      },
    },
  ],

  inventaire: [
    { label: "Ajuster le stock", icon: <Package className="w-4 h-4" /> },
    { label: "Historique des mouvements", icon: <Clock className="w-4 h-4" /> },
    { label: "Voir le produit", icon: <Eye className="w-4 h-4" /> },
  ],

  promotions: [
    { label: "Modifier", icon: <Edit2 className="w-4 h-4" /> },
    { label: "Dupliquer", icon: <Copy className="w-4 h-4" /> },
    {
      label: "Désactiver",
      icon: <Slash className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Slash className="w-5 h-5" />,
        iconVariant: "warning",
        title: "Désactiver la promotion",
        description: "Cette promotion ne sera plus appliquée.",
        confirmLabel: "Désactiver",
        confirmVariant: "primary",
      },
      onClick: async () => {
        console.log("Désactiver promotion");
      },
    },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer la promotion",
        description: "Cette promotion sera supprimée définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer promotion");
      },
    },
  ],

  campagnes: [
    { label: "Voir les statistiques", icon: <BarChart2 className="w-4 h-4" /> },
    { label: "Modifier", icon: <Edit2 className="w-4 h-4" /> },
    { label: "Dupliquer", icon: <Copy className="w-4 h-4" /> },
    {
      label: "Terminer la campagne",
      icon: <Slash className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Slash className="w-5 h-5" />,
        iconVariant: "warning",
        title: "Terminer la campagne",
        description: "Cette campagne sera arrêtée immédiatement.",
        confirmLabel: "Terminer",
        confirmVariant: "primary",
      },
      onClick: async () => {
        console.log("Terminer campagne");
      },
    },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer la campagne",
        description: "Cette campagne sera supprimée définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer campagne");
      },
    },
  ],

  cartesCadeaux: [
    { label: "Voir le solde", icon: <Eye className="w-4 h-4" /> },
    { label: "Renvoyer l'e-mail", icon: <RotateCw className="w-4 h-4" /> },
    divider,
    {
      label: "Désactiver la carte",
      icon: <Slash className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Slash className="w-5 h-5" />,
        iconVariant: "warning",
        title: "Désactiver la carte cadeau",
        description: "Cette carte cadeau sera désactivée immédiatement.",
        confirmLabel: "Désactiver",
        confirmVariant: "primary",
      },
      onClick: async () => {
        console.log("Désactiver carte cadeau");
      },
    },
  ],

  pages: [
    { label: "Modifier", icon: <Edit2 className="w-4 h-4" /> },
    { label: "Voir sur le site", icon: <Maximize2 className="w-4 h-4" /> },
    { label: "Dupliquer", icon: <Copy className="w-4 h-4" /> },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer la page",
        description: "Cette page sera supprimée définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer page");
      },
    },
  ],

  blogArticles: [
    { label: "Modifier", icon: <Edit2 className="w-4 h-4" /> },
    { label: "Voir l'article", icon: <Maximize2 className="w-4 h-4" /> },
    { label: "Dupliquer", icon: <Copy className="w-4 h-4" /> },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer l'article",
        description: "Cet article sera supprimé définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer article");
      },
    },
  ],

  bannieres: [
    { label: "Modifier", icon: <Edit2 className="w-4 h-4" /> },
    { label: "Aperçu", icon: <Eye className="w-4 h-4" /> },
    { label: "Dupliquer", icon: <Copy className="w-4 h-4" /> },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer la bannière",
        description: "Cette bannière sera supprimée définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer bannière");
      },
    },
  ],

  categories: [
    { label: "Modifier", icon: <Edit2 className="w-4 h-4" /> },
    { label: "Nouvelle sous-catégorie", icon: <Plus className="w-4 h-4" /> },
    {
      label: "Réordonner (glisser)",
      icon: <GripVertical className="w-4 h-4" />,
    },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer la catégorie",
        description: "Cette catégorie sera supprimée définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer catégorie");
      },
    },
  ],

  equipe: [
    { label: "Modifier le rôle", icon: <UserCog className="w-4 h-4" /> },
    { label: "Renvoyer l'invitation", icon: <RotateCw className="w-4 h-4" /> },
    divider,
    {
      label: "Retirer le membre",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Retirer le membre",
        description: "Ce membre sera retiré de l'équipe.",
        confirmLabel: "Retirer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Retirer membre");
      },
    },
  ],

  mediatheque: [
    { label: "Voir", icon: <Eye className="w-4 h-4" /> },
    { label: "Remplacer", icon: <RotateCw className="w-4 h-4" /> },
    { label: "Copier le lien", icon: <Link2 className="w-4 h-4" /> },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer le média",
        description: "Ce fichier média sera supprimé définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer média");
      },
    },
  ],

  zonesLivraison: [
    { label: "Modifier", icon: <Edit2 className="w-4 h-4" /> },
    { label: "Dupliquer", icon: <Copy className="w-4 h-4" /> },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer la zone de livraison",
        description: "Cette zone de livraison sera supprimée définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer zone");
      },
    },
  ],

  taxes: [
    { label: "Modifier", icon: <Edit2 className="w-4 h-4" /> },
    divider,
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer la règle de taxe",
        description: "Cette règle de taxe sera supprimée définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer taxe");
      },
    },
  ],

  journalActivite: [
    { label: "Voir les détails", icon: <Eye className="w-4 h-4" /> },
    { label: "Copier l'identifiant", icon: <Copy className="w-4 h-4" /> },
  ],

  avis: [
    { label: "Répondre", icon: <MessageSquare className="w-4 h-4" /> },
    { label: "Voir le produit", icon: <Eye className="w-4 h-4" /> },
    divider,
    {
      label: "Rejeter",
      icon: <XCircle className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <XCircle className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Rejeter l'avis",
        description: "Cet avis sera rejeté et ne sera pas publié.",
        confirmLabel: "Rejeter",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Rejeter avis");
      },
    },
    {
      label: "Supprimer",
      icon: <Trash2 className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Trash2 className="w-5 h-5" />,
        iconVariant: "danger",
        title: "Supprimer l'avis",
        description: "Cet avis sera supprimé définitivement.",
        confirmLabel: "Supprimer",
        confirmVariant: "danger",
      },
      onClick: async () => {
        console.log("Supprimer avis");
      },
    },
  ],

  liensTracables: [
    { label: "Voir les statistiques", icon: <Eye className="w-4 h-4" /> },
    { label: "Copier le lien", icon: <RotateCw className="w-4 h-4" /> },
    divider,
    {
      label: "Désactiver le lien",
      icon: <Slash className="w-4 h-4" />,
      destructive: true,
      confirm: {
        icon: <Slash className="w-5 h-5" />,
        iconVariant: "warning",
        title: "Désactiver le lien",
        description: "Ce lien traçable sera désactivé immédiatement.",
        confirmLabel: "Désactiver",
        confirmVariant: "primary",
      },
      onClick: async () => {
        console.log("Désactiver lien");
      },
    },
  ],
};
