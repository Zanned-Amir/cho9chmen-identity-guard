import type { NotificationStatus } from "@/features/backoffice/components/NotificationPopover";
import type { Notification } from "./api";

// The backend (NotificationService.notify) only stores a `type` + raw
// `data` payload — there's no server-side title/message template, so the
// human-readable lines shown in the popover are built here from `data`.
// Mirrors backend NOTIFICATION_TEMPLATES_TYPES (notification.types.ts);
// any type not recognized here still renders instead of crashing (see the
// default case), just with a generic label.

/**
 * What one row of the notification feed says.
 *
 * Two lines, because a single line had to choose between being scannable
 * and being useful. `title` says what happened in a few words, so a full
 * bell can be read at a glance; `detail` carries the specifics you would
 * otherwise have to open the order to find — who, how much, how to reach
 * them. `detail` is optional: some events have nothing to add, and an
 * empty second line is worse than no second line.
 */
export interface NotificationText {
  title: string;
  detail?: string;
}

const CURRENCY_LABEL: Record<string, string> = { TND: "DT" };

export function formatNotification(notification: Notification): NotificationText {
  const d = notification.data ?? {};
  const str = (key: string) => (typeof d[key] === "string" ? (d[key] as string) : "");
  const num = (key: string) => (typeof d[key] === "number" ? (d[key] as number) : undefined);

  /** "249,900 DT" — the same three decimals the rest of the app shows. */
  const money = (amountKey: string, currencyKey = "currency") => {
    const raw = d[amountKey];
    const amount = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(amount)) return undefined;
    const currency = str(currencyKey) || "TND";
    const formatted = amount.toLocaleString("fr-FR", {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    });
    return `${formatted} ${CURRENCY_LABEL[currency] ?? currency}`;
  };

  /** Joins only the parts that have a value, so a missing customer name
   * never leaves a stray separator behind. */
  const line = (...parts: (string | undefined)[]) => {
    const kept = parts.filter((part): part is string => Boolean(part && part.trim()));
    return kept.length ? kept.join(" · ") : undefined;
  };

  const reference = str("order_reference") || str("reference");
  const customer = line(str("customer_name"), str("customer_email"));

  switch (notification.type) {
    // ── Account security ──
    case "auth.login_detected":
      return {
        title: "Nouvelle connexion",
        detail: line(str("device"), str("ip_address")),
      };
    case "auth.password_changed":
      return { title: "Mot de passe modifié" };
    case "auth.m2fa_enabled":
      return { title: "Double authentification activée" };

    // ── System ──
    case "system.alert":
      return { title: "Alerte système", detail: str("message") || undefined };
    case "system.maintenance":
      return { title: "Maintenance planifiée", detail: str("message") || undefined };
    case "backoffice.new_activity":
      return {
        title: `${str("actor_name") || "Un administrateur"} a modifié ${str("entity_type") || "une ressource"}`,
        detail: line(str("action"), num("entity_id") ? `#${num("entity_id")}` : undefined),
      };

    // ── Orders ──
    // The reference moved to the second line. A feed of "Commande
    // ORD-20260825-000412" rows is a wall of near-identical strings you
    // have to read character by character; what actually tells two
    // orders apart is who placed them and for how much.
    case "order.created":
      return {
        title: "Nouvelle commande",
        detail: line(reference, customer, money("total")),
      };
    case "order.confirmed":
      return { title: "Commande confirmée", detail: line(reference, customer) };
    case "order.shipped":
      return {
        title: "Commande expédiée",
        detail: line(
          reference,
          str("carrier"),
          str("tracking_number") ? `Suivi ${str("tracking_number")}` : undefined,
        ),
      };
    case "order.delivered":
      return { title: "Commande livrée", detail: line(reference, customer) };
    case "order.cancelled":
      return { title: "Commande annulée", detail: line(reference, str("reason")) };
    case "order.refunded":
      return { title: "Commande remboursée", detail: line(reference, money("amount")) };
    case "order.transfer_declared":
      return {
        title: "Virement déclaré",
        detail: line(
          reference,
          customer,
          money("total"),
          str("transfer_reference") ? `Réf. ${str("transfer_reference")}` : undefined,
        ),
      };

    // ── Returns ──
    case "order_return.requested":
      return { title: "Demande de retour", detail: line(reference, "À traiter") };
    case "order_return.approved":
      return { title: "Retour approuvé", detail: reference };
    case "order_return.refused":
      return { title: "Retour refusé", detail: line(reference, str("reason")) };
    case "order_return.received":
      return { title: "Retour reçu", detail: line(reference, "À rembourser") };
    case "order_return.refunded":
      return { title: "Retour remboursé", detail: line(reference, money("amount")) };

    // ── Reviews & payments ──
    case "review.received":
      return { title: "Nouvel avis client", detail: str("product_name") || undefined };
    case "payment.completed":
      return { title: "Paiement reçu", detail: line(reference, money("amount")) };
    case "payment.failed":
      return {
        title: "Paiement échoué",
        detail: line(reference, "La commande reste en attente"),
      };

    // ── Inventory ──
    // Says what to do, not only what happened: "il reste 2 unités" is a
    // fact, "à réapprovisionner" is the reason the row exists.
    case "inventory.low_stock": {
      const remaining = num("current_stock");
      return {
        title: `Stock faible · ${str("product_name")}`,
        detail: line(
          str("sku"),
          remaining !== undefined
            ? `Il reste ${remaining} ${remaining > 1 ? "unités" : "unité"}`
            : undefined,
          "À réapprovisionner",
        ),
      };
    }
    case "inventory.out_of_stock":
      return {
        title: `Rupture de stock · ${str("product_name")}`,
        detail: line(str("sku"), "Retiré de la vente"),
      };

    // ── Identity Guard ──
    case "guard.company_imitation":
      return {
        title: `${d.is_test ? "[Test] " : ""}Une page imite votre connexion`,
        detail: line(str("fake_domain"), `imite ${str("imitated_domain")}`, `${num("detections") ?? 1} détection(s)`),
      };
    case "guard.member_protected":
      return {
        title: str("action") === "warn" ? "Page suspecte sur votre navigateur" : "Fausse page bloquée sur votre navigateur",
        detail: line(str("fake_domain"), str("imitated_brand") ? `imite ${str("imitated_brand")}` : ""),
      };
    case "guard.domains_to_review": {
      const domains = Array.isArray(d.domains) ? (d.domains as string[]) : [];
      return {
        title: `${str("organization_name") || "Une entreprise"} : domaines à vérifier`,
        detail: domains.join(", ") || undefined,
      };
    }
    case "guard.company_request":
      return { title: "Nouvelle demande d'entreprise", detail: str("company_name") || undefined };
    case "guard.fake_reported":
      return {
        title: "Page signalée comme fausse",
        detail: line(str("domain"), `${num("reports") ?? 1} signalement(s)`),
      };

    // ── Reports ──
    case "analytics.daily_report":
      return {
        title: "Rapport quotidien",
        detail: line(`${num("orders_count") ?? 0} commandes`, money("revenue")),
      };

    default:
      return { title: str("message") || notification.type };
  }
}

/**
 * Where clicking a notification should take you.
 *
 * The destination is the place you can act on what happened, not just a
 * page about it: an order notification opens that order, a stock alert
 * opens that product. Every path here is a real route from routes.ts.
 *
 * Returns undefined when there is nothing specific to open — a password
 * change, or an event whose payload is missing the id it would need. The
 * row stays clickable (it still marks itself read); it just doesn't
 * navigate, which is better than dropping the reader on a page that
 * can't tell them anything.
 */
export function resolveNotificationLink(
  notification: Notification,
): string | undefined {
  const d = notification.data ?? {};
  const id = (key: string): number | undefined => {
    const value = d[key];
    // Ids arrive as numbers from the API, but a payload assembled
    // elsewhere can stringify them; both are usable, anything else is not.
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
      return Number(value);
    }
    return undefined;
  };

  const orderId = id("order_id");
  const returnId = id("order_return_id");
  const productId = id("product_id");

  switch (notification.type) {
    case "order.created":
    case "order.confirmed":
    case "order.shipped":
    case "order.delivered":
    case "order.cancelled":
    case "order.refunded":
    case "order.transfer_declared":
    case "payment.completed":
    case "payment.failed":
      return orderId ? `/backoffice/sales/orders/${orderId}` : undefined;

    case "order_return.requested":
    case "order_return.approved":
    case "order_return.refused":
    case "order_return.received":
    case "order_return.refunded":
      return returnId
        ? `/backoffice/sales/orders/returns/${returnId}`
        : "/backoffice/sales/orders/returns";

    // The product page is where you'd restock or unpublish; the inventory
    // list is the fallback when the alert didn't name a product.
    case "inventory.low_stock":
    case "inventory.out_of_stock":
      return productId
        ? `/backoffice/products/${productId}`
        : "/backoffice/products/inventaire";

    case "review.received":
      return "/backoffice/products/avis";

    case "analytics.daily_report":
      return "/backoffice/analytics/reports";

    case "guard.company_imitation":
      return "/org/overview";
    case "guard.domains_to_review":
      return "/backoffice/shield/companies";
    case "guard.fake_reported":
      return "/backoffice/shield/feedback";
    case "guard.company_request":
      return "/backoffice/shield/company-requests";

    case "backoffice.new_activity":
      return "/backoffice/team/activity-report";

    case "system.alert":
    case "system.maintenance":
      return "/backoffice/team/system-logs";

    case "auth.login_detected":
      return "/backoffice/team/sessions";

    // A password change or a 2FA switch is a notice, not a task. There is
    // no backoffice page that adds anything to what the row already says.
    default:
      return undefined;
  }
}

/** The one-line form, for anywhere a single string is all that fits.
 * The feed itself renders the two lines separately. */
export function formatNotificationTitle(notification: Notification): string {
  const { title, detail } = formatNotification(notification);
  return detail ? `${title} · ${detail}` : title;
}

// Always the real category, whether or not it's been read — read/unread
// is its own dimension now (NotificationItem's `isRead`, which drives the
// row's background), not something that used to collapse this dot to grey.
export function formatNotificationStatus(notification: Notification): NotificationStatus {
  switch (notification.type) {
    case "inventory.out_of_stock":
    case "payment.failed":
    case "guard.company_imitation":
      return "urgent";
    case "guard.domains_to_review":
    case "guard.fake_reported":
    case "guard.company_request":
      return "warning";
    case "inventory.low_stock":
    case "order.cancelled":
    case "order_return.requested":
    case "order_return.refused":
    case "system.maintenance":
      return "warning";
    case "order.delivered":
    case "order.confirmed":
    case "order_return.approved":
    case "order_return.refunded":
    case "payment.completed":
    case "review.received":
      return "success";
    case "order.transfer_declared":
      // Money the team has to match against a bank statement before the
      // order moves. Not an alarm, but not something to scroll past.
      return "warning";
    case "system.alert": {
      const level = notification.data?.level;
      if (level === "critical") return "urgent";
      if (level === "warning") return "warning";
      return "info";
    }
    default:
      return "info";
  }
}

const MINUTE = 60;
const HOUR = MINUTE * 60;
const DAY = HOUR * 24;

/** "il y a 2 min" / "il y a 1 h" / "hier" / "12/08/2026" — same relative
 * scale the previous mock notifications used, applied to real timestamps. */
export function formatNotificationTimestamp(isoDate: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(isoDate).getTime()) / 1000);

  if (seconds < MINUTE) return "à l'instant";
  if (seconds < HOUR) return `il y a ${Math.floor(seconds / MINUTE)} min`;
  if (seconds < DAY) return `il y a ${Math.floor(seconds / HOUR)} h`;
  if (seconds < 2 * DAY) return "hier";
  if (seconds < 7 * DAY) return `il y a ${Math.floor(seconds / DAY)} j`;
  return new Date(isoDate).toLocaleDateString("fr-FR");
}
