import { NBSP } from "@/lib/utils";
/**
 * French copy for the refusals the API reports by code.
 *
 * The backend is English throughout — messages, logs, comments — and it
 * stays that way: instead of shipping a French sentence, a refused action
 * comes back as a stable `code` plus the `params` that make it specific
 * (see backend `common/errors/error-codes.ts`). This file is where those
 * become something a user reads.
 *
 * Two consequences worth knowing:
 *
 * - The sentence is built *here*, so French can put the count, the names
 *   and the remedy wherever French wants them, rather than wherever the
 *   English original happened to. Adding a second language later means
 *   adding a second table, not touching a single service.
 * - A code with no entry below falls back to the API's English message.
 *   That is deliberate — an untranslated but accurate sentence beats a
 *   generic "something went wrong".
 */

/** Whatever the matching backend throw put in `params`. */
type Params = Record<string, unknown>;

/**
 * French for the per-field messages class-validator returns.
 *
 * These arrive as an array of English sentences rather than as a code,
 * and Nest prefixes a nested object's own path onto each one, so a bad
 * phone in the guest block reached the customer as the literal
 * "guest_checkout.Invalid phone number format". Matched on the
 * sentence after that prefix is stripped.
 */
const VALIDATION_MESSAGES: Record<string, string> = {
  "invalid phone number format":
    "Numéro de téléphone invalide. Un numéro tunisien compte 8 chiffres.",
  "you can only use either coupon_codes or gift_card_codes, not both":
    "Un code promo et une carte cadeau ne peuvent pas être utilisés sur la même commande.",
};

/**
 * One class-validator line in French, or null when it has no
 * translation — in which case the caller shows its own fallback
 * rather than an English sentence with a DTO path glued to the front.
 */
export function validationMessage(entry: string): string | null {
  const trimmed = entry.trim();
  if (!trimmed) return null;
  // `guest_checkout.Invalid phone number format` → the sentence.
  const sentence = trimmed.replace(/^(?:[a-z0-9_]+\.)+/i, "").trim();
  return VALIDATION_MESSAGES[sentence.toLowerCase()] ?? null;
}

function asNames(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : [];
}

function asCount(value: unknown): number {
  return typeof value === "number" ? value : 0;
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** `s` when there is more than one — the ending French agreement needs. */
function plural(count: number, singular: string, pluralForm: string): string {
  return count > 1 ? pluralForm : singular;
}

/**
 * `« Chaise », « Table » et 4 autres` — the blocking records named rather
 * than counted. "12 produits l'utilisent" leaves you hunting for the
 * twelve; three names and a remainder tells you where to start.
 */
function nameList(names: string[], total: number, max = 3): string {
  const named = names.slice(0, max).map((name) => `« ${name} »`);
  const remaining = total - named.length;

  if (named.length === 0) {
    return `${total} élément${plural(total, "", "s")}`;
  }

  const list =
    named.length === 1
      ? named[0]
      : `${named.slice(0, -1).join(", ")} et ${named[named.length - 1]}`;

  if (remaining <= 0) return list;
  return `${list} et ${remaining} autre${plural(remaining, "", "s")}`;
}

/** "3 produits y sont rattachés (« A », « B » et 1 autre)" */
function attachedProducts(params: Params): string {
  const names = asNames(params.names);
  const total = asCount(params.total);
  const verb = total > 1 ? "y sont rattachés" : "y est rattaché";
  return `${total} produit${plural(total, "", "s")} ${verb} (${nameList(names, total)})`;
}

/** `129 DT` — the same shape prices take everywhere on the site. */
function asAmount(value: unknown): string | null {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return null;
  return `${amount.toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}${NBSP}DT`;
}

/** The API names a payment method, a delivery method or an order status
 * by its own code; these are the words a customer reads. Kept here
 * rather than imported from features/orders so app/lib does not depend
 * on a feature. */
const PAYMENT_METHODS: Record<string, string> = {
  card: "le paiement par carte",
  cash: "le paiement à la livraison",
  gift_card: "la carte cadeau",
  transfer: "le virement bancaire",
};

const DELIVERY_METHODS: Record<string, string> = {
  home_delivery: "la livraison à domicile",
  store_pickup: "le retrait en magasin",
};

const ORDER_STATUSES: Record<string, string> = {
  pending: "en attente de paiement",
  processing: "en préparation",
  confirmed: "confirmée",
  shipped: "expédiée",
  "delivered-paid": "livrée et payée",
  cancelled: "annulée",
  refunded: "remboursée",
};

function paymentMethod(value: unknown): string {
  const key = asText(value);
  return (key && PAYMENT_METHODS[key]) ?? "ce moyen de paiement";
}

function deliveryMethod(value: unknown): string {
  const key = asText(value);
  return (key && DELIVERY_METHODS[key]) ?? "ce mode de livraison";
}

function orderStatus(value: unknown): string {
  const key = asText(value);
  return (key && ORDER_STATUSES[key]) ?? "son statut actuel";
}

const TRACKED_LINK_ACTIONS: Record<string, string> = {
  deactivate: "la désactiver",
  delete: "la supprimer",
  backdate: "lui donner une date de fin passée",
};

export const API_ERROR_MESSAGES: Record<string, (params: Params) => string> = {
  // ─── Categories ────────────────────────────────────────────────────────
  PRODUCT_CATEGORY_MUST_BE_LEAF: (p) => {
    const names = asNames(p.names);
    const total = asCount(p.total) || names.length;
    return `Un produit ne peut être rattaché qu'à une catégorie sans sous-catégorie. ${nameList(names, total)} ${total > 1 ? "en possèdent" : "en possède"}. Choisissez plutôt une de leurs sous-catégories.`;
  },
  CATEGORY_HAS_PRODUCTS_CANNOT_BE_PARENT: (p) =>
    `Cette catégorie ne peut pas devenir une catégorie parente : ${attachedProducts(p)}. Un produit ne peut être rattaché qu'à une catégorie sans sous-catégorie, réaffectez-les d'abord ailleurs.`,
  CATEGORY_HAS_PRODUCTS_CANNOT_DELETE: (p) =>
    `Cette catégorie ne peut pas être supprimée : ${attachedProducts(p)}. Réaffectez ces produits à une autre catégorie avant de la supprimer.`,
  CATEGORY_HAS_PRODUCTS_CANNOT_MOVE: () =>
    "Cette catégorie ne peut pas être déplacée sous une autre catégorie : des produits y sont directement rattachés. Réaffectez-les d'abord, ou déplacez plutôt une de ses sous-catégories.",
  CATEGORY_HAS_PRODUCTS_CANNOT_BE_CHILD: () =>
    "Cette catégorie ne peut pas devenir une sous-catégorie : des produits y sont directement rattachés. Réaffectez-les d'abord.",
  CATEGORY_HAS_CHILDREN_CANNOT_DELETE: () =>
    "Cette catégorie ne peut pas être supprimée : elle contient encore des sous-catégories. Déplacez-les ou supprimez-les d'abord.",
  CATEGORY_USED_BY_COUPON: (p) =>
    `Cette catégorie ne peut pas être supprimée : elle est ciblée par le code promo « ${asText(p.coupon) ?? "inconnu"} ». Modifiez ou supprimez ce code promo d'abord.`,
  CATEGORY_USED_BY_TAX_RULE: (p) =>
    `Cette catégorie ne peut pas être supprimée : elle est utilisée par la règle de TVA « ${asText(p.taxRule) ?? "inconnue"} ». Modifiez cette règle d'abord.`,

  // ─── Brands ────────────────────────────────────────────────────────────
  BRAND_HAS_PRODUCTS_CANNOT_DELETE: (p) =>
    `Cette marque ne peut pas être supprimée : ${attachedProducts(p)}. Réaffectez ces produits à une autre marque avant de la supprimer.`,
  BRAND_USED_BY_COUPON: (p) =>
    `Cette marque ne peut pas être supprimée : elle est ciblée par le code promo « ${asText(p.coupon) ?? "inconnu"} ». Modifiez ou supprimez ce code promo d'abord.`,

  // ─── Products & attributes ─────────────────────────────────────────────
  ATTRIBUTE_USED_BY_PRODUCTS: (p) => {
    const names = asNames(p.names);
    const total = asCount(p.total);
    return `Cet attribut ne peut pas être supprimé : ${total} produit${plural(total, "", "s")} ${total > 1 ? "l'utilisent" : "l'utilise"} (${nameList(names, total)}). Retirez-le de ces produits avant de le supprimer.`;
  },
  PRODUCT_HAS_STOCK_MOVEMENTS: () =>
    "Ce produit ne peut pas être supprimé définitivement : il possède un historique de mouvements de stock. Conservez-le dans la corbeille.",
  PRODUCT_HAS_ORDER_ITEMS: () =>
    "Ce produit ne peut pas être supprimé définitivement : il apparaît dans des commandes existantes. Conservez-le dans la corbeille.",
  PRODUCT_HAS_VARIANTS: () =>
    "Ce produit ne peut pas être supprimé définitivement : il possède encore des déclinaisons. Supprimez-les ou rattachez-les ailleurs d'abord.",

  // ─── Users ─────────────────────────────────────────────────────────────
  USER_HAS_ORDERS: () =>
    "Ce compte ne peut pas être supprimé définitivement : des commandes y sont rattachées. Conservez-le dans la corbeille.",
  USER_HAS_STOCK_MOVEMENTS: () =>
    "Ce compte ne peut pas être supprimé définitivement : il a enregistré des mouvements de stock. Conservez-le dans la corbeille.",
  USER_HAS_GIFT_CARDS: () =>
    "Ce compte ne peut pas être supprimé définitivement : des cartes cadeaux y sont rattachées. Conservez-le dans la corbeille.",
  USER_HAS_REVIEWS: () =>
    "Ce compte ne peut pas être supprimé définitivement : des avis y sont rattachés. Conservez-le dans la corbeille.",

  // ─── Shipping ──────────────────────────────────────────────────────────
  SHIPPER_USED_BY_ORDERS: (p) => {
    const total = asCount(p.total);
    return `Ce transporteur ne peut pas être supprimé : il est utilisé par ${total} commande${plural(total, "", "s")}. Désactivez-le plutôt.`;
  },

  // ─── Marketing ─────────────────────────────────────────────────────────
  TRACKED_LINK_USED_ON_HOMEPAGE: (p) => {
    const sections = asCount(p.sections);
    const visible = asCount(p.visible);
    const detail = visible > 0 ? `${visible} visible${plural(visible, "", "s")}` : "masquée(s)";
    const action = TRACKED_LINK_ACTIONS[String(p.action)] ?? "la modifier";
    return `Cette page spéciale alimente ${sections} section${plural(sections, "", "s")} de l'accueil (${detail}). Retirez-la de la personnalisation de l'accueil avant de ${action}.`;
  },
  CAMPAIGN_PERIOD_OVERLAPS: (p) => {
    const campaign = asText(p.campaign);
    const startsOn = asText(p.startsOn);
    const endsOn = asText(p.endsOn);
    // The API sends plain ISO dates precisely so the phrasing of the range
    // is decided here — "du … au …" has no English equivalent worth
    // translating word for word.
    const range = startsOn
      ? endsOn
        ? ` (du ${startsOn} au ${endsOn})`
        : ` (à partir du ${startsOn})`
      : "";
    return `Cette période chevauche la campagne déjà programmée${campaign ? ` « ${campaign} »` : ""}${range}. Une seule campagne peut être active à la fois.`;
  },

  // ─── Search ────────────────────────────────────────────────────────────
  SEARCH_REDIRECT_CHAIN_TOO_LONG: () =>
    "Cette redirection crée une chaîne trop longue. Simplifiez vos règles.",

  // ─── Access ────────────────────────────────────────────────────────────
  PRE_PROD_ACCESS_RESTRICTED: () =>
    "Cet environnement de pré-production est réservé aux comptes de test autorisés.",
  TURNSTILE_SECRET_NOT_CONFIGURED: () =>
    "Turnstile ne peut pas être activé : la clé secrète (TURNSTILE_SECRET_KEY) n'est pas configurée sur le serveur. Sans elle, toutes les connexions seraient refusées.",
  TURNSTILE_VERIFICATION_FAILED: () =>
    "Vérification anti-robot invalide ou expirée. Réessayez.",

  // ─── Storefront availability ───────────────────────────────────────────
  // The only code here that the API does not produce: nginx returns it
  // when `site-gate` has the API closed, so the request never reaches
  // NestJS at all (see deploy/production/OPERATIONS.md). It is in the same
  // table because the client cannot tell the difference and should not
  // have to — a refusal is a refusal, whichever layer wrote it.
  SITE_CLOSED: () =>
    "Le service est temporairement fermé pour maintenance. Réessayez dans quelques minutes.",
  CONTACT_FORM_DISABLED: () =>
    "Le formulaire de contact est temporairement indisponible. Merci de nous joindre par téléphone ou par e-mail.",
// ─── Checkout availability ─────────────────────────────────────────────
  // The shop can write its own maintenance notice in Paramètres. When it
  // has, that sentence is the message and this default steps aside.
  STORE_UNDER_MAINTENANCE: (p) =>
    asText(p.custom_message) ??
    "La boutique est en maintenance. Réessayez dans quelques minutes.",
  CHECKOUT_TEMPORARILY_DISABLED: (p) =>
    asText(p.custom_message) ??
    "La commande est momentanément indisponible. Votre panier est conservé, réessayez dans quelques minutes.",
  CHECKOUT_GUEST_NOT_ALLOWED: () =>
    "La commande sans compte n'est pas disponible. Créez un compte ou connectez-vous pour finaliser.",
  CHECKOUT_ACCOUNT_REQUIRED: () =>
    "Un compte est nécessaire pour commander. Créez-en un ou connectez-vous, votre panier est conservé.",
  CHECKOUT_LOGIN_REQUIRED: () =>
    "Votre session a expiré. Reconnectez-vous pour finaliser la commande.",
  CHECKOUT_TOO_MANY_ITEMS: (p) => {
    const maximum = asCount(p.maximum);
    return `Une commande est limitée à ${maximum} article${plural(maximum, "", "s")}. Retirez-en quelques-uns ou passez une seconde commande.`;
  },
  CHECKOUT_PRODUCT_UNAVAILABLE: (p) => {
    const product = asText(p.product);
    return product
      ? `« ${product} » n'est plus disponible à la vente. Retirez-le du panier pour continuer.`
      : "Un des produits du panier n'est plus disponible à la vente. Retirez-le pour continuer.";
  },
  CHECKOUT_SHIPPING_ADDRESS_REQUIRED: () =>
    "Une adresse de livraison est nécessaire pour cette commande.",
  CHECKOUT_MINIMUM_ORDER_AMOUNT: (p) => {
    const minimum = asAmount(p.minimum);
    return minimum
      ? `Le montant minimum de commande est de ${minimum}. Ajoutez un article pour l'atteindre.`
      : "Le montant de votre commande est inférieur au minimum accepté.";
  },
  CHECKOUT_MAXIMUM_ORDER_AMOUNT: (p) => {
    const maximum = asAmount(p.maximum);
    return maximum
      ? `Le montant maximum de commande est de ${maximum}. Retirez un article ou passez une seconde commande.`
      : "Le montant de votre commande dépasse le maximum accepté.";
  },

  // ─── Moyens de paiement ────────────────────────────────────────────────
  PAYMENT_METHOD_UNAVAILABLE_FOR_DELIVERY: (p) =>
    `${paymentMethod(p.payment_method)} n'est pas disponible avec ${deliveryMethod(p.delivery_method)}. Choisissez un autre moyen de paiement ou un autre mode de livraison.`,
  PAYMENT_METHOD_UNAVAILABLE: (p) =>
    `${paymentMethod(p.payment_method)} n'est pas disponible pour le moment. Choisissez-en un autre.`,
  BANK_TRANSFER_UNAVAILABLE: () =>
    "Le virement bancaire n'est pas disponible pour le moment. Choisissez un autre moyen de paiement.",
  BANK_TRANSFER_MINIMUM_AMOUNT: (p) => {
    const minimum = asAmount(p.minimum);
    return minimum
      ? `Le virement bancaire est possible à partir de ${minimum}. En dessous, choisissez un autre moyen de paiement.`
      : "Le montant est trop faible pour un virement bancaire. Choisissez un autre moyen de paiement.";
  },
  ONLINE_PAYMENT_UNAVAILABLE: () =>
    "Le paiement en ligne n'est pas disponible pour le moment. Vous pouvez payer à la livraison.",
  PAYMENT_PROVIDER_UNAVAILABLE: () =>
    "Le paiement en ligne est momentanément indisponible. Réessayez dans quelques instants ou choisissez un autre moyen de paiement.",

  // ─── Commandes ─────────────────────────────────────────────────────────
  ORDER_NOT_YOURS: () => "Cette commande n'est pas rattachée à votre compte.",
  ORDER_CANNOT_BE_CANCELLED: () =>
    "Cette commande ne peut plus être annulée car elle est déjà en cours d'acheminement. Demandez un retour à sa réception.",
  ORDER_CANNOT_BE_EDITED: (p) =>
    `Une commande ${orderStatus(p.status)} ne peut plus être modifiée.`,
  ORDER_STATUS_TRANSITION_INVALID: (p) =>
    `Une commande ${orderStatus(p.current)} ne peut pas passer à « ${orderStatus(p.target)} ».`,
  ORDER_ALREADY_PAID: () => "Cette commande est déjà payée.",
  ORDER_CANNOT_BE_PAID: () =>
    "Cette commande ne peut plus être payée. Contactez-nous si vous pensez qu'il s'agit d'une erreur.",
  ORDER_NOTHING_LEFT_TO_PAY: () => "Cette commande n'a plus rien à payer.",
  ORDER_NOT_AWAITING_PAYMENT: () =>
    "Seule une commande encore en attente de paiement peut passer au paiement à la livraison.",
  ORDER_NOT_PAID_BY_BANK_TRANSFER: () =>
    "Cette commande n'est pas réglée par virement bancaire.",
  SHIPPER_UNKNOWN: (p) => {
    const shipper = asText(p.shipper);
    return shipper
      ? `Le transporteur « ${shipper} » n'existe pas.`
      : "Ce transporteur n'existe pas.";
  },
  SHIPPER_DEACTIVATED: (p) => {
    const shipper = asText(p.shipper);
    return `Le transporteur${shipper ? ` « ${shipper} »` : ""} est désactivé et ne peut pas être utilisé. Réactivez-le ou choisissez-en un autre.`;
  },

  // ─── Transporteur intégré ──────────────────────────────────────────────
  //
  // Chaque refus dit quoi faire ensuite : l'expédition peut toujours
  // partir en saisissant la référence à la main, et c'est ce que le
  // message doit rappeler plutôt que de laisser l'équipe devant un échec
  // sans issue.
  SHIPPING_CARRIER_UNREACHABLE: () =>
    "Le transporteur n'a pas répondu. Le colis n'a pas été créé : réessayez, ou expédiez en saisissant la référence à la main.",
  SHIPPING_CARRIER_UNAUTHORIZED: () =>
    "Le transporteur a refusé les identifiants de la boutique. Le colis n'a pas été créé. Prévenez un administrateur.",
  SHIPPING_CARRIER_REJECTED_PARCEL: (p) => {
    const field = asText(p.field);
    const detail = asText(p.detail);
    const what = field
      ? `Le transporteur a refusé le colis : le champ « ${field} » ne lui convient pas.`
      : "Le transporteur a refusé les informations du colis.";
    return detail ? `${what} (${detail})` : what;
  },
  SHIPPING_PARCEL_CREATION_FAILED: () =>
    "Le colis n'a pas pu être créé chez le transporteur. La commande n'a pas été expédiée.",
  SHIPPING_PARCEL_UNKNOWN: () =>
    "Le transporteur ne connaît pas ce numéro de suivi.",
  SHIPPING_GOVERNORATE_UNKNOWN: (p) => {
    const governorate = asText(p.governorate);
    return governorate
      ? `Le transporteur ne dessert pas le gouvernorat « ${governorate} ».`
      : "Le transporteur ne dessert pas le gouvernorat de cette commande.";
  },
  SHIPPING_ORDER_NOT_SHIPPABLE: () =>
    "Cette commande n'a pas d'adresse de livraison complète : le colis ne peut pas être créé.",
  SHIPPING_TRACKING_CODE_NOT_EDITABLE: () =>
    "Seule une commande déjà expédiée peut recevoir un numéro de suivi.",
  SHIPPING_CARRIER_NOT_CONFIGURED: (p) => {
    const shipper = asText(p.shipper);
    return `${shipper ? `« ${shipper} »` : "Ce transporteur"} a une API, mais ses identifiants ne sont pas configurés sur le serveur.`;
  },

  // ─── Réclamations ──────────────────────────────────────────────────────
  SHIPPING_CLAIMS_UNSUPPORTED: (p) => {
    const shipper = asText(p.shipper);
    return `${shipper ? `« ${shipper} »` : "Ce transporteur"} ne gère pas les réclamations par API. Contactez-le directement.`;
  },
  SHIPPING_CLAIM_PARCEL_PENDING: () =>
    "Ce colis n'est pas encore parti : modifiez-le directement au lieu d'ouvrir une réclamation.",
  SHIPPING_CLAIM_VALUE_INVALID: (p) => {
    const detail = asText(p.detail);
    return detail
      ? `Le transporteur a refusé la valeur saisie (${detail}).`
      : "Le transporteur a refusé la valeur saisie pour ce motif.";
  },
  SHIPPING_CLAIM_NOT_CANCELLABLE: () =>
    "Cette réclamation est déjà prise en charge : elle ne peut plus être annulée.",
  SHIPPING_CLAIM_UNKNOWN: () =>
    "Le transporteur ne connaît pas cette réclamation.",

  // ─── Panier ────────────────────────────────────────────────────────────
  CART_PRODUCT_OUT_OF_STOCK: (p) => {
    const product = asText(p.product);
    return product
      ? `« ${product} » est en rupture de stock.`
      : "Ce produit est en rupture de stock.";
  },
  CART_INSUFFICIENT_STOCK: (p) => {
    const available = asCount(p.available);
    const product = asText(p.product);
    return `Il ne reste que ${available} exemplaire${plural(available, "", "s")}${product ? ` de « ${product} »` : ""}. La quantité a été ajustée.`;
  },
  CART_EMPTY_CANNOT_SHARE: () =>
    "Un panier vide ne peut pas être partagé. Ajoutez au moins un article.",
  SHARED_CART_LINK_EXPIRED: () =>
    "Ce lien de panier partagé a expiré. Demandez-en un nouveau à la personne qui vous l'a envoyé.",
  SHARED_CART_NO_AVAILABLE_ITEMS: () =>
    "Aucun produit de ce panier partagé n'est encore disponible.",
  CART_NO_CUSTOMER_TO_REMIND: () =>
    "Ce panier n'est rattaché à aucun client : aucune relance ne peut être envoyée.",
// ─── Connexion et état du compte ───────────────────────────────────────
  ACCOUNT_SUSPENDED: (p) => {
    const until = asText(p.suspension_ends_at);
    const reason = asText(p.suspension_reason);
    const when = until
      ? ` jusqu'au ${new Date(until).toLocaleDateString("fr-FR")}`
      : "";
    return `Votre compte est suspendu${when}.${reason ? ` Motif : ${reason}.` : ""} Contactez-nous pour le réactiver.`;
  },
  ACCOUNT_DELETED: () =>
    "Ce compte a été supprimé. Contactez-nous si vous souhaitez le restaurer.",
  LOGIN_SCOPE_BACKOFFICE_DENIED: () =>
    "Ce compte n'a pas accès à l'espace d'administration. Connectez-vous depuis la boutique.",
  LOGIN_SCOPE_CUSTOMER_DENIED: () =>
    "Ce compte est un compte interne. Connectez-vous depuis l'espace d'administration.",
  INVALID_CREDENTIALS: () => "E-mail ou mot de passe incorrect.",
  SESSION_EXPIRED: () => "Votre session a expiré. Reconnectez-vous.",
  SESSION_REFRESH_NOT_ALLOWED: () =>
    "L'état de votre compte ne permet plus de prolonger la session. Reconnectez-vous.",
  REFRESH_TOKEN_INVALID: () =>
    "Votre session n'est plus valide. Reconnectez-vous.",
  REFRESH_TOKEN_REUSED: () =>
    "Votre session a été renouvelée depuis un autre onglet. Reconnectez-vous.",

  // ─── Jeton d'accès ─────────────────────────────────────────────────────
  ACCESS_TOKEN_EXPIRED: () => "Votre session a expiré. Reconnectez-vous.",
  ACCESS_TOKEN_INVALID: () =>
    "Votre session n'est pas valide. Reconnectez-vous.",
  ACCESS_TOKEN_NOT_ACTIVE: () =>
    "Votre session n'est pas encore active. Réessayez dans un instant.",
  ACCESS_TOKEN_MISSING: () =>
    "Vous devez être connecté pour effectuer cette action.",
  AUTHENTICATION_FAILED: () =>
    "L'authentification a échoué. Reconnectez-vous pour continuer.",
  TWO_FACTOR_REQUIRED: () =>
    "La double authentification est requise pour cette action.",

  // ─── Mots de passe, invitations et vérification ────────────────────────
  PASSWORD_MUST_DIFFER: () =>
    "Le nouveau mot de passe doit être différent de l'ancien.",
  PASSWORD_RESET_TOKEN_INVALID: () =>
    "Ce lien de réinitialisation est invalide ou a déjà été utilisé. Demandez-en un nouveau.",
  PASSWORD_RESET_TOKEN_EXPIRED: () =>
    "Ce lien de réinitialisation a expiré. Demandez-en un nouveau.",
  PASSWORD_RESET_OTP_INVALID: () =>
    "Ce code de réinitialisation est incorrect.",
  PASSWORD_RESET_OTP_EXPIRED: () =>
    "Ce code de réinitialisation a expiré. Demandez-en un nouveau.",
  INVITATION_LINK_INVALID: () =>
    "Ce lien d'invitation est invalide ou a déjà été utilisé. Demandez à un administrateur de le renvoyer.",
  INVITATION_LINK_EXPIRED: () =>
    "Ce lien d'invitation a expiré. Demandez à un administrateur de le renvoyer.",
  EMAIL_ALREADY_VERIFIED: () => "Cette adresse e-mail est déjà vérifiée.",
  EMAIL_VERIFICATION_TOKEN_INVALID: () =>
    "Ce lien de vérification est invalide ou a expiré. Demandez-en un nouveau.",
  EMAIL_VERIFICATION_OTP_INVALID: () => "Ce code de vérification est incorrect.",
  EMAIL_VERIFICATION_OTP_EXPIRED: () =>
    "Ce code de vérification a expiré. Demandez-en un nouveau.",
  EMAIL_CHANGE_SAME_ADDRESS: () =>
    "La nouvelle adresse e-mail est identique à l'actuelle.",
  EMAIL_ALREADY_IN_USE: () =>
    "Cette adresse e-mail est déjà utilisée par un autre compte.",

  // ─── Double authentification ───────────────────────────────────────────
  TWO_FACTOR_NOT_ENABLED: () =>
    "La double authentification n'est pas activée sur ce compte.",
  TWO_FACTOR_ALREADY_ENABLED: () =>
    "La double authentification est déjà activée sur ce compte.",
  TWO_FACTOR_ALREADY_DISABLED: () =>
    "La double authentification est déjà désactivée sur ce compte.",
  TWO_FACTOR_METHOD_UNSUPPORTED: () =>
    "Cette méthode de double authentification n'est pas prise en charge.",
  TWO_FACTOR_AUTHENTICATOR_NOT_SET_UP: () =>
    "Aucune application d'authentification n'est configurée sur ce compte.",
  TWO_FACTOR_CODE_INVALID: () =>
    "Ce code d'authentification est incorrect.",
  TWO_FACTOR_OTP_INVALID: (p) => {
    const remaining = asCount(p.remaining);
    return remaining > 0
      ? `Code incorrect. Il vous reste ${remaining} tentative${plural(remaining, "", "s")}.`
      : "Code incorrect.";
  },
  TWO_FACTOR_OTP_EXPIRED: () =>
    "Ce code a expiré ou n'est plus valide. Demandez-en un nouveau.",
  TWO_FACTOR_TOO_MANY_ATTEMPTS: () =>
    "Trop de tentatives incorrectes. Demandez un nouveau code.",
// ─── Retours et remboursements ─────────────────────────────────────────
  RETURN_ONLY_DELIVERED_ORDERS: () =>
    "Seule une commande livrée peut faire l'objet d'un retour.",
  RETURN_ONLY_SHIPPED_OR_DELIVERED: () =>
    "Seule une commande expédiée ou livrée peut faire l'objet d'un retour.",
  RETURN_QUANTITY_EXCEEDS_RETURNABLE: (p) => {
    const available = asCount(p.available);
    return available > 0
      ? `Il ne reste que ${available} exemplaire${plural(available, "", "s")} retournable${plural(available, "", "s")} sur cette ligne.`
      : "Cette ligne n'a plus d'exemplaire retournable.";
  },
  RETURN_APPROVED_QUANTITY_TOO_HIGH: () =>
    "La quantité approuvée ne peut pas dépasser la quantité demandée.",
  RETURN_RECEIVED_QUANTITY_TOO_HIGH: () =>
    "La quantité reçue ne peut pas dépasser la quantité approuvée.",
  RETURN_STATUS_TRANSITION_INVALID: (p) => {
    const current = asText(p.current);
    const target = asText(p.target);
    return `Un retour${current ? ` « ${current} »` : ""} ne peut pas passer${target ? ` à « ${target} »` : " à ce statut"}.`;
  },
  RETURN_RESOLUTION_LOCKED: (p) => {
    const status = asText(p.status);
    return `La résolution d'un article ne peut plus être modifiée sur un retour${status ? ` « ${status} »` : " dans cet état"}.`;
  },
  RETURN_APPROVE_BEFORE_PICKUP: () =>
    "Approuvez le retour avant de programmer un enlèvement.",
  RETURN_REFERENCE_GENERATION_FAILED: () =>
    "La référence du retour n'a pas pu être générée. Réessayez.",
  ORDER_CANNOT_BE_REFUNDED: (p) =>
    `Une commande ${orderStatus(p.status)} ne peut pas être remboursée.`,
  REFUND_AMOUNT_REQUIRED: () =>
    "Indiquez un montant à rembourser, ou sélectionnez au moins un article.",
  REFUND_EXCEEDS_REMAINING: (p) => {
    const remaining = asAmount(p.remaining);
    return remaining
      ? `Il ne reste que ${remaining} remboursable sur cette commande.`
      : "Le montant demandé dépasse ce qu'il reste à rembourser sur cette commande.";
  },
  REFUND_QUANTITY_EXCEEDS_REFUNDABLE: (p) => {
    const available = asCount(p.available);
    return available > 0
      ? `Il ne reste que ${available} exemplaire${plural(available, "", "s")} remboursable${plural(available, "", "s")} pour ce produit.`
      : "Ce produit n'a plus d'exemplaire remboursable.";
  },

  // ─── Cartes cadeaux ────────────────────────────────────────────────────
  GIFT_CARDS_DISABLED: () =>
    "Les cartes cadeaux sont désactivées pour le moment.",
  GIFT_CARD_NOT_ACTIVE: () => "Cette carte cadeau n'est pas active.",
  GIFT_CARD_EXPIRED: () => "Cette carte cadeau a expiré.",
  GIFT_CARD_INSUFFICIENT_BALANCE: () =>
    "Le solde de cette carte cadeau ne couvre pas le montant demandé.",
  GIFT_CARD_CANCELLED_CANNOT_REFUND: () =>
    "Une carte cadeau annulée ne peut pas être recréditée.",
  GIFT_CARD_CODE_REQUIRED: () => "Saisissez au moins un code de carte cadeau.",
  GIFT_CARD_CODE_INVALID: () =>
    "Aucun des codes saisis ne correspond à une carte cadeau valide.",
  GIFT_CARD_REDEEMED_CANNOT_EXPIRE: () =>
    "Une carte cadeau déjà utilisée ne peut pas être marquée expirée.",
  GIFT_CARD_HAS_TRANSACTIONS_CANNOT_DELETE: () =>
    "Cette carte cadeau ne peut pas être supprimée : elle porte des transactions. Annulez-la plutôt.",
  GIFT_CARD_CODE_GENERATION_FAILED: () =>
    "Le code de la carte cadeau n'a pas pu être généré. Réessayez.",

  // ─── Avis ──────────────────────────────────────────────────────────────
  REVIEW_EDIT_WINDOW_CLOSED: () =>
    "Le délai de modification de cet avis est dépassé.",
  REVIEW_COOLDOWN_ACTIVE: (p) => {
    const availableAt = asText(p.available_at);
    const subject = asText(p.target_type) === "product" ? "ce produit" : "cet élément";
    return availableAt
      ? `Vous pourrez donner un nouvel avis sur ${subject} à partir du ${new Date(availableAt).toLocaleDateString("fr-FR")}.`
      : `Vous ne pouvez pas encore donner un nouvel avis sur ${subject}.`;
  },
  REVIEW_MODERATION_ACTION_INVALID: () => "Cette action de modération n'existe pas.",
// ─── Catalogue : étiquettes, attributs, déclinaisons ───────────────────
  TAG_NAME_REQUIRED: () => "Donnez un nom à l'étiquette.",
  TAG_ALREADY_EXISTS: (p) => {
    const name = asText(p.name);
    return name
      ? `L'étiquette « ${name} » existe déjà.`
      : "Une étiquette porte déjà ce nom.";
  },
  ATTRIBUTE_NAME_REQUIRED: () => "Donnez un nom à l'attribut.",
  ATTRIBUTE_ALREADY_EXISTS: (p) => {
    const name = asText(p.name);
    return name
      ? `L'attribut « ${name} » existe déjà.`
      : "Un attribut porte déjà ce nom.";
  },
  ATTRIBUTE_OPTION_COLOR_REQUIRED: (p) => {
    const option = asText(p.option);
    return `L'option${option ? ` « ${option} »` : ""} doit avoir une couleur, car l'attribut est de type couleur.`;
  },
  ATTRIBUTE_OPTION_IMAGE_REQUIRED: (p) => {
    const option = asText(p.option);
    return `L'option${option ? ` « ${option} »` : ""} doit avoir une image, car l'attribut est de type image.`;
  },
  ATTRIBUTE_DUPLICATED_IN_PAYLOAD: () =>
    "Le même attribut est renseigné deux fois. Gardez une seule ligne par attribut.",
  VARIANT_ATTRIBUTE_VALUES_REQUIRED: () =>
    "Une déclinaison doit porter au moins une valeur d'attribut (couleur, taille…).",
  PRODUCT_BASE_ATTRIBUTES_REQUIRED: () =>
    "Renseignez d'abord la combinaison de base de ce produit : c'est elle qui sert de référence à ses déclinaisons.",
  PRODUCT_ATTRIBUTE_VALUES_CANNOT_BE_CLEARED: (p) =>
    p.is_variant === true
      ? "Une déclinaison doit garder au moins une valeur d'attribut."
      : "Ce produit a les déclinaisons activées : il doit garder sa propre combinaison de base.",
  VARIANT_COMBINATION_ALREADY_EXISTS: () =>
    "Une déclinaison avec exactement la même combinaison existe déjà sur ce produit.",
  PARENT_PRODUCT_VARIANTS_NOT_ENABLED: () =>
    "Le produit parent n'a pas les déclinaisons activées. Activez-les d'abord sur le parent.",
  PARENT_PRODUCT_DELETED: () =>
    "Le produit parent est dans la corbeille. Restaurez-le d'abord.",
  PARENT_PRODUCT_IS_VARIANT: () =>
    "Le produit choisi est lui-même une déclinaison : il ne peut pas en avoir à son tour.",
  PRODUCT_CANNOT_BE_OWN_PARENT: () =>
    "Un produit ne peut pas être son propre parent.",
  PARENT_WITH_VARIANTS_CANNOT_BECOME_VARIANT: () =>
    "Ce produit a déjà des déclinaisons : il ne peut pas devenir lui-même une déclinaison. Supprimez-les d'abord.",
  VARIANT_CANNOT_HAVE_VARIANTS: () =>
    "Une déclinaison ne peut pas avoir ses propres déclinaisons.",
  CANNOT_DISABLE_VARIANTS_WITH_VARIANTS: () =>
    "Ce produit a encore des déclinaisons. Supprimez-les avant de désactiver les déclinaisons.",
  DEFAULT_VARIANT_ONLY_ON_PARENT: () =>
    "La déclinaison par défaut se définit sur le produit parent, pas sur une déclinaison.",
  DEFAULT_VARIANT_NOT_A_VARIANT: () =>
    "Le produit choisi n'est pas une déclinaison de ce produit.",
  PRODUCT_ACTIVE_BEFORE_AVAILABLE_ON: () =>
    "Un produit ne peut pas être actif tant que sa date de mise en vente est dans le futur.",
  PRODUCT_NOT_DELETED: () =>
    "Ce produit n'est pas dans la corbeille : il n'y a rien à restaurer.",

  // ─── Stock ─────────────────────────────────────────────────────────────
  STOCK_REMOVAL_EXCEEDS_AVAILABLE: (p) => {
    const available = asCount(p.available);
    const requested = asCount(p.requested);
    return `Impossible de retirer ${requested} unité${plural(requested, "", "s")} : il n'y en a que ${available} en stock.`;
  },
  STOCK_MOVEMENT_CANNOT_BE_REVERSED: (p) => {
    const available = asCount(p.available);
    const requested = asCount(p.requested);
    return `Ce mouvement ne peut pas être annulé : le stock actuel (${available}) est inférieur à la quantité du mouvement (${requested}).`;
  },
  STOCK_RESERVATION_NO_ITEMS: () => "Aucun article à réserver.",
  STOCK_RESERVATION_INVALID_QUANTITY: () =>
    "Une des quantités demandées n'est pas valide.",
  // ─── Liens courts ──────────────────────────────────────────────────────
  SHORT_LINK_ALIAS_INVALID: () =>
    "Cet alias n'est pas valide. Utilisez des lettres, des chiffres et des tirets, sans espace.",
  SHORT_LINK_ALIAS_TAKEN: (p) => {
    const alias = asText(p.alias);
    return alias
      ? `L'alias « ${alias} » est déjà utilisé par un autre lien. Choisissez-en un autre.`
      : "Cet alias est déjà utilisé par un autre lien. Choisissez-en un autre.";
  },

  STOCK_INSUFFICIENT_FOR_PRODUCTS: (p) => {
    const count = asCount(p.count);
    return count > 0
      ? `${count} produit${plural(count, "", "s")} n'${count > 1 ? "ont" : "a"} pas assez de stock pour cette opération.`
      : "Un ou plusieurs produits n'ont pas assez de stock.";
  },
};
