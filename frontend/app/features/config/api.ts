import { api } from "@/lib/axios";

interface Envelope<T> {
  data: T;
  server_meta: { success: boolean; statusCode: number; timestamp: string };
}

const unwrap = <T>(promise: Promise<{ data: Envelope<T> }>) =>
  promise.then((response) => response.data.data);

export interface ExtraFee {
  name: string;
  label: string;
  type: "percentage" | "fixed";
  value: number;
  applies_to: "card" | "cod" | "pay_at_store" | "all";
  is_active: boolean;
}

export interface StoreConfig {
  id: number;
  store_name: string;
  store_address: string | null;
  store_google_maps_url: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  tax_id: string | null;
  timezone: string;
  // Security
  backoffice_m2fa_enabled: boolean;
  /** Off creates new accounts already verified, skipping the
   * confirmation step entirely. */
  require_email_confirmation: boolean;
  backoffice_password_policy: string;
  session_expiration_minutes: number;
  alert_on_new_device: boolean;
  // Cloudflare Turnstile on the password login form and a guest's
  // checkout submission — the two endpoints with no account to
  // rate-limit against. Only takes effect once both are set: a site key
  // with the toggle off does nothing, and the toggle on with no key
  // configured yet doesn't render a broken widget.
  turnstile_enabled: boolean;
  turnstile_site_key: string | null;
  /** Meta (Facebook) pixel id, or null for a shop running no ads. Public
   * by nature — it is embedded in the page for anyone to read. */
  meta_pixel_id: string | null;
  // Store settings
  is_under_maintenance: boolean;
  maintenance_message: string | null;
  // Off (default): only the storefront goes down — MaintenanceGuard exempts
  // staff sessions from the write-block. On: staff lose that exemption
  // too, for the rarer situation where staff writing concurrently is
  // itself the risk. Only meaningful while is_under_maintenance is on.
  maintenance_blocks_backoffice: boolean;
  checkout_disabled: boolean;
  checkout_disabled_message: string | null;
  contact_form_disabled: boolean;
  contact_form_disabled_message: string | null;
  enable_category_depth_limit: boolean;
  max_category_depth: number;
  shipping_fee: number;
  free_shipping_above: number | null;
  default_tax_rate: number;
  tax_inclusive_pricing: boolean;
  show_tax_id_on_invoices: boolean;
  // Off hides the profit/margin figures (Bénéfice, Marge) on the product
  // create, edit and detail pages — cost_price and every other pricing
  // field stay visible, only the derived profit numbers are gated.
  show_profit_margin: boolean;
  /** Storefront switch: whether a product's star rating and review count
   * are shown on its card and detail page. Reviews keep working either
   * way — this is display only. */
  show_product_ratings: boolean;
  extra_fees: ExtraFee[];
  minimum_order_amount: number | null;
  // `null` = no cap. Enforced at checkout alongside maximum_items_per_order.
  maximum_order_amount: number | null;
  maximum_items_per_order: number;
  // Maximum number of coupon/discount codes that can be combined
  // ("accumulated") on a single order — enforced by the backend both when
  // resolving coupons at checkout/admin order creation and, therefore, at
  // final order placement (same resolver runs at both points).
  max_accumulated_coupons: number;
  // Same idea, for gift cards — enforced by GiftCardService when it
  // resolves gift_card_codes at checkout.
  max_accumulated_gift_cards: number;
  // Master on/off switches, checked before any code is even looked up —
  // distinct from the accumulation caps above (those limit *how many*,
  // these decide *whether at all*).
  accept_coupon_codes: boolean;
  accept_gift_cards: boolean;
  maximum_delivery_days: number;
  // Width of the delivery *window* shown once an order is confirmed (e.g.
  // "22 - 27 août") — a span from the estimated date above, not a second
  // independent estimate.
  delivery_window_value: number;
  delivery_window_unit: "days" | "hours";
  require_account_for_checkout: boolean;
  allow_guest_checkout: boolean;
  currency: string;
  payment_card: boolean;
  payment_cash: boolean;
  payment_at_store: boolean;
  // Offline bank transfer. Only actually offered at checkout when a RIB is
  // configured too — the backend pairs the two, since a transfer with no
  // destination is an order the customer can't pay.
  payment_transfer: boolean;
  bank_transfer_beneficiary: string | null;
  bank_transfer_bank_name: string | null;
  bank_transfer_rib: string | null;
  /** How long a transfer order's stock stays reserved, quoted verbatim to
   * the customer ("réservée 48 heures"). */
  bank_transfer_hold_hours: number;
  /** Order total below which bank transfer isn't offered. `null` = no
   * floor. */
  bank_transfer_min_amount: number | null;
  review_cycle_days: number;
  // Default state of the "Notifier le client" checkbox across every
  // order-lifecycle action — each modal still lets the admin override it
  // per action, this just sets where the checkbox starts.
  default_notify_customer: boolean;
  // Same idea, separate setting, for the order-return lifecycle (créer,
  // approuver, refuser, recevoir, rembourser/échanger un retour).
  default_notify_customer_returns: boolean;
  /** Staff working hours, shop time, whole hours (end exclusive). */
  working_hours_start: number;
  working_hours_end: number;
  // Store-wide kill switches — checked by EmailWorker/SmsWorker on every
  // job, e.g. to go quiet during a maintenance window. No Telegram switch
  // here — that integration is 2FA/login-OTP delivery only, not a
  // notification channel (see backend StoreConfig's own comment).
  // email_notifications_enabled only ever gates non-critical templates —
  // password reset, OTP, verification, and other account-security emails
  // always send regardless.
  sms_notifications_enabled: boolean;
  email_notifications_enabled: boolean;
  /** The staff app's push channel — checked at PushWorker.process, so
   * turning it off stops delivery without unregistering any device. */
  push_notifications_enabled: boolean;
}

export type UpdateStoreConfigPayload = Partial<
  Omit<
    StoreConfig,
    | "id"
    | "backoffice_m2fa_enabled"
    | "require_email_confirmation"
    | "backoffice_password_policy"
    | "session_expiration_minutes"
    | "alert_on_new_device"
  >
>;

export interface UpdateSecurityConfigPayload {
  backoffice_m2fa_enabled?: boolean;
  require_email_confirmation?: boolean;
  backoffice_password_policy?: string;
  session_expiration_minutes?: number;
  alert_on_new_device?: boolean;
  turnstile_enabled?: boolean;
  /** The public site key only — the matching secret key lives server-side
   * only (TURNSTILE_SECRET_KEY), never sent to or from this form. */
  turnstile_site_key?: string;
}

// Mirrors UpdateStoreConfigSecurityDto's own split — "Paiements" is its own
// settings tab/endpoint/permission, not folded into the general PATCH /config.
export interface UpdatePaymentsConfigPayload {
  payment_card?: boolean;
  payment_cash?: boolean;
  payment_at_store?: boolean;
  payment_transfer?: boolean;
  bank_transfer_beneficiary?: string;
  bank_transfer_bank_name?: string;
  bank_transfer_rib?: string;
  bank_transfer_hold_hours?: number;
  bank_transfer_min_amount?: number | null;
}

// Same split, for the notification-channel kill switches.
export interface UpdateNotificationsConfigPayload {
  sms_notifications_enabled?: boolean;
  email_notifications_enabled?: boolean;
  push_notifications_enabled?: boolean;
}

// Same split, for maintenance mode — checkout_disabled rides the same
// endpoint/payload (see UpdateStoreConfigMaintenanceDto's own comment) but
// is sent from its own form/card, never together with the maintenance
// fields in the same submit.
export interface UpdateMaintenanceConfigPayload {
  is_under_maintenance?: boolean;
  maintenance_message?: string;
  maintenance_blocks_backoffice?: boolean;
  checkout_disabled?: boolean;
  checkout_disabled_message?: string;
  contact_form_disabled?: boolean;
  contact_form_disabled_message?: string;
}

/** The unauthenticated slice of StoreConfig the storefront is allowed to
 * see — mirrors StoreConfigService.getPublicConfig exactly. Deliberately
 * a separate type rather than Partial<StoreConfig>: everything here is
 * always present, so cart/checkout code never has to guard fields that
 * can't actually be missing. */
export interface PublicStoreConfig {
  payment_card: boolean;
  payment_cash: boolean;
  payment_at_store: boolean;
  // Already ANDed with "a RIB exists" server-side, so checkout can offer
  // the option on this flag alone.
  payment_transfer: boolean;
  // Safe to publish — a RIB is what you hand out in order to be paid, and
  // a guest's confirmation screen has to render it with no session.
  bank_transfer_beneficiary: string | null;
  bank_transfer_bank_name: string | null;
  bank_transfer_rib: string | null;
  bank_transfer_hold_hours: number;
  /** Order total below which bank transfer isn't offered. `null` = no
   * floor. Checkout hides the option under it, and the backend refuses it
   * regardless. */
  bank_transfer_min_amount: number | null;
  shipping_fee: number;
  store_address: string | null;
  store_google_maps_url: string | null;
  is_under_maintenance: boolean;
  maintenance_message: string | null;
  // Whether maintenance mode also blocks staff writes right now, not just
  // customers — see StoreConfig's own comment on the field.
  maintenance_blocks_backoffice: boolean;
  checkout_disabled: boolean;
  checkout_disabled_message: string | null;
  contact_form_disabled: boolean;
  contact_form_disabled_message: string | null;
  currency: string;
  free_shipping_above: number | null;
  maximum_items_per_order: number;
  maximum_delivery_days: number;
  require_account_for_checkout: boolean;
  allow_guest_checkout: boolean;
  extra_fees: ExtraFee[];
  // Already ANDed with "a site key is actually configured" server-side —
  // true here always means "render the widget", never "on but broken".
  turnstile_enabled: boolean;
  turnstile_site_key: string | null;
  /** Meta (Facebook) pixel id, or null for a shop running no ads. The
   * storefront loads no script at all until the visitor accepts
   * cookies, so publishing this is not the same as tracking anyone. */
  meta_pixel_id: string | null;
  /** Whether product cards and the product detail page show the star
   * rating and review count. Lives on the *public* config because the
   * cards that read it render for anonymous shoppers. Display only —
   * reviews are still collected and listed under the Avis tab. */
  show_product_ratings: boolean;
  /** What the backend's IsPasswordPolicy decorator actually enforces on
   * a customer password (register, storefront change/reset-password) —
   * a deployment-wide policy, not per-store like the backoffice one. */
  password_policy: PasswordPolicy;
  /** Resolved requirements behind the admin-configured
   * backoffice_password_policy preset — for every backoffice password
   * field (change-password, set-password, reset-password, an admin
   * resetting a member's password). Public, like password_policy above,
   * so any signed-in staff member can render the checklist regardless of
   * whether their role holds config:read. */
  backoffice_password_policy: PasswordPolicy;
}

export interface PasswordPolicy {
  min_length: number;
  require_uppercase: boolean;
  require_lowercase: boolean;
  require_numbers: boolean;
  require_special_chars: boolean;
}

export const configApi = {
  get: () => unwrap<StoreConfig>(api.get("/config")),

  // Public — no session needed, which is the whole point: the cart summary
  // has to show a real delivery fee and free-shipping threshold to signed-
  // out visitors too.
  getPublic: () => unwrap<PublicStoreConfig>(api.get("/config/p")),

  update: (payload: UpdateStoreConfigPayload) =>
    unwrap<StoreConfig>(api.patch("/config", payload)),

  updateSecurity: (payload: UpdateSecurityConfigPayload) =>
    unwrap<StoreConfig>(api.patch("/config/security", payload)),

  updatePayments: (payload: UpdatePaymentsConfigPayload) =>
    unwrap<StoreConfig>(api.patch("/config/payments", payload)),

  updateNotifications: (payload: UpdateNotificationsConfigPayload) =>
    unwrap<StoreConfig>(api.patch("/config/notifications", payload)),

  updateMaintenance: (payload: UpdateMaintenanceConfigPayload) =>
    unwrap<StoreConfig>(api.patch("/config/maintenance", payload)),

  getLogo: () =>
    unwrap<{ url: string | null; data: unknown }>(api.get("/config/logo")),

  uploadLogo: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return unwrap<{ url: string }>(
      api.patch("/config/logo/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      }),
    );
  },

  deleteLogo: () => unwrap<{ success: boolean }>(api.delete("/config/logo")),
};
