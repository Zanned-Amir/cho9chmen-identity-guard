import * as Joi from 'joi';

export const validationSchema = Joi.object({
  // Application configuration
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'pre-production', 'test')
    .default('development'),
  PORT: Joi.number().default(3000),
  VERSION: Joi.string().default('1.0'),
  APP_NAME: Joi.string().default('Backend Starter'),
  FRONTEND_URL: Joi.string().default('http://localhost:3000'),
  // Shares auth cookies across subdomains — ".dev.example.com" when
  // the API is on api.dev.example.com and the app on
  // dev.example.com. Empty means host-only, correct when both live on
  // one host.
  COOKIE_DOMAIN: Joi.string().allow('').default(''),
  // Prefix for the session cookie names, e.g. 'dev_' on pre-prod, so a
  // parent-domain production cookie never shadows the pre-prod one.
  COOKIE_NAME_PREFIX: Joi.string().allow('').pattern(/^[A-Za-z0-9_-]*$/).default(''),
  // lax | strict | none | auto. 'auto' keeps the old rule (none in
  // production, lax elsewhere). Subdomains of one domain are same-site,
  // so 'lax' is enough there and is the tighter choice.
  COOKIE_SAMESITE: Joi.string()
    .valid('lax', 'strict', 'none', 'auto')
    .default('auto'),
  NOTIFICATIONS_ENABLED: Joi.boolean().default(true),
  // Organization timeline entries older than this are deleted daily; 0 keeps them forever.
  ORGANIZATION_ACTIVITY_RETENTION_DAYS: Joi.number().integer().min(0).default(365),

  // Pre-production access gate. When true, only the e-mails listed in
  // PRE_PROD_ALLOWLIST_FILE may log in, register, or come back through
  // OAuth — see PreProdAccessService. Off everywhere unless set, so
  // development and production are untouched.
  PRE_PROD_ACCESS_ENABLED: Joi.boolean().default(false),
  PRE_PROD_ALLOWLIST_FILE: Joi.string().default('pre-prod-allowlist.json'),

  // Backoffice network gate. When enabled, a staff session is only
  // accepted from an address in BACKOFFICE_IP_ALLOWLIST_FILE — or from a
  // browser that has answered the developer bypass challenge.
  BACKOFFICE_IP_GUARD_ENABLED: Joi.boolean().default(false),
  BACKOFFICE_IP_ALLOWLIST_FILE: Joi.string().default(
    'backoffice-ip-allowlist.json',
  ),
  // Only enable behind a reverse proxy you control that overwrites
  // X-Forwarded-For. On a directly-exposed server this would let a client
  // choose its own address and walk through the gate.
  BACKOFFICE_IP_TRUST_PROXY: Joi.boolean().default(false),
  // The shared developer code. Without one, the gate has no bypass door
  // at all and an off-network admin simply cannot get in.
  BACKOFFICE_IP_BYPASS_CODE: Joi.string().allow('').default(''),
  // Signs the bypass grant cookie. Set it explicitly on any deployment
  // running more than one instance, or a grant issued by one is rejected
  // by the next; left unset, a random per-boot key is used.
  BACKOFFICE_IP_BYPASS_SECRET: Joi.string().allow('').default(''),
  BACKOFFICE_IP_BYPASS_TTL_HOURS: Joi.number().positive().default(8),
  // Where the storefront lives. Empty by default and resolved from
  // FRONTEND_URL when unset — the two named the same thing, so a
  // deployment that updated FRONTEND_URL (the obvious one) left this
  // pointing at localhost and every tracked-link redirect sent the
  // visitor to their own machine. Silent, because a 302 to localhost
  // looks like a working redirect from the server's side.
  STOREFRONT_URL: Joi.string().allow('').default(''),
  // The backend's own public origin — short links (/api/sl/:slug) are
  // served directly by this API, not by the frontend, so the shareable
  // short URL is built from this instead of FRONTEND_URL/STOREFRONT_URL.
  BACKEND_URL: Joi.string().default('http://localhost:3000'),
  // Where a shared short link points. nginx on the site domain forwards
  // this path to /api/sl, so a link handed to a customer carries the
  // shop's address instead of the API host. Empty keeps the old
  // BACKEND_URL/api/sl form, which never stops working either way.
  SHORT_LINK_BASE_URL: Joi.string().allow('').default(''),
  // S3 configuration
  S3_PROVIDER: Joi.string().valid('s3', 'minio').default('s3'),
  S3_ENDPOINT: Joi.string().required(),
  S3_BUCKET: Joi.string().required(),
  S3_REGION: Joi.string().required(),
  S3_ACCESS_KEY_ID: Joi.string().required(),
  S3_SECRET_ACCESS_KEY: Joi.string().required(),

  // Database configuration
  DATABASE_HOST: Joi.string().required(),
  DATABASE_PORT: Joi.number().default(5432),
  DATABASE_NAME: Joi.string().required(),
  // Whether to speak TLS to Postgres. Explicit rather than derived from
  // NODE_ENV: a containerised database on the same host has no TLS and
  // refuses the handshake, while a managed provider requires it.
  DATABASE_SSL: Joi.string().valid('true', 'false', 'auto').default('auto'),
  // Only meaningful when DATABASE_SSL is on. False accepts any
  // certificate, which encrypts without authenticating.
  DATABASE_SSL_REJECT_UNAUTHORIZED: Joi.boolean().default(true),
  // 'auto': on outside production. In production keep it off and run
  // migrations (src/database/migrations) — leaving it on lets a stray
  // entity edit rewrite the live schema.
  DATABASE_SYNCHRONIZE: Joi.string()
    .valid('true', 'false', 'auto')
    .default('auto'),
  DATABASE_USER: Joi.string().required(),
  DATABASE_PASSWORD: Joi.string().required(),

  // Cache configuration (Redis)
  REDIS_PORT: Joi.number().default(6379),
  REDIS_HOST: Joi.string().required(),
  REDIS_PASSWORD: Joi.string().optional(),
  REDIS_DB: Joi.number().default(0),

  // BullMQ configuration (Redis for Queues)
  BULLMQ_REDIS_PORT: Joi.number().default(6379),
  BULLMQ_REDIS_HOST: Joi.string().required(),
  BULLMQ_REDIS_PASSWORD: Joi.string().optional(),
  BULLMQ_REDIS_DB: Joi.number().default(1),

  // JWT configuration
  JWT_SECRET: Joi.string().required(),
  JWT_EXPIRES_IN: Joi.string().default('10m'),

  JWT_REFRESH_SECRET: Joi.string().required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),

  // Email configuration for production
  EMAIL_HOST: Joi.string().required(),
  EMAIL_PORT: Joi.number().required(),
  EMAIL_USER: Joi.string().required(),
  EMAIL_PASSWORD: Joi.string().required(),
  EMAIL_FROM: Joi.string().required(),
  IS_EMAIL_SECURE: Joi.boolean().default(false),

  // How email images reach the reader. 'inline' embeds them as cid:
  // attachments; 'hosted' links them from EMAIL_ASSETS_URL (default
  // FRONTEND_URL/email/*.png) — use it when your SMTP relay turns inline
  // images into ordinary attachments (Brevo does).
  EMAIL_IMAGES: Joi.string().valid('hosted', 'inline').default('inline'),
  EMAIL_ASSETS_URL: Joi.string().allow('').default(''),
  // Footer social icons — each one only renders when its URL is set.
  SOCIAL_FACEBOOK_URL: Joi.string().allow('').optional(),
  SOCIAL_INSTAGRAM_URL: Joi.string().allow('').optional(),
  SOCIAL_TIKTOK_URL: Joi.string().allow('').optional(),
  SOCIAL_WHATSAPP_URL: Joi.string().allow('').optional(),

  // Email configuration for test (local mail catcher)
  EMAIL_PROFILE: Joi.string().valid('live', 'test', 'auto').default('auto'),
  EMAIL_HOST_TEST: Joi.string().optional(),
  EMAIL_PORT_TEST: Joi.number().optional(),
  EMAIL_USER_TEST: Joi.string().optional(),
  EMAIL_PASSWORD_TEST: Joi.string().optional(),
  EMAIL_FROM_TEST: Joi.string().optional(),
  IS_EMAIL_SECURE_TEST: Joi.boolean().default(false),
  // Whether to send SMTP credentials. Tri-state like EMAIL_PROFILE,
  // because the right answer follows the profile: a local mail catcher
  // needs no auth, and every real provider rejects a session without it.
  // 'auto' sends them whenever the active profile has both a user and a
  // password — which is what makes one setting work for both.
  EMAIL_AUTH_ENABLED: Joi.string()
    .valid('true', 'false', 'auto')
    .default('auto'),
  ENABLE_EMAIL_SERVICE: Joi.boolean().default(false),
  ENABLE_DOCUMENTATION: Joi.boolean().default(false),

  // Password policy configuration
  PASSWORD_MIN_LENGTH: Joi.number().default(8),
  PASSWORD_REQUIRE_UPPERCASE: Joi.boolean().default(true),
  PASSWORD_REQUIRE_LOWERCASE: Joi.boolean().default(true),
  PASSWORD_REQUIRE_NUMBERS: Joi.boolean().default(true),
  PASSWORD_REQUIRE_SPECIAL_CHARS: Joi.boolean().default(false),

  // Google OAuth configuration
  GOOGLE_ENABLED: Joi.boolean().default(false),
  GOOGLE_CLIENT_ID: Joi.string().when('GOOGLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  GOOGLE_CLIENT_SECRET: Joi.string().when('GOOGLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  // Client ids a *mobile* Google id_token may be addressed to, comma
  // separated. Native sign-in mints tokens whose `aud` is the platform
  // client id (Android, iOS) rather than the server's own, so
  // OauthService.loginWithGoogleIdToken accepts a list. GOOGLE_CLIENT_ID
  // is always included on top of whatever is set here — Expo's Google
  // provider issues against the web client id on Android.
  //
  // Optional: leaving it unset simply means native Google sign-in is off,
  // and the endpoint says so rather than failing at boot.
  GOOGLE_MOBILE_CLIENT_IDS: Joi.string().allow('').optional(),

  GOOGLE_CALLBACK_URL: Joi.string().when('GOOGLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),

  // Facebook OAuth configuration
  FACEBOOK_ENABLED: Joi.boolean().default(false),
  FACEBOOK_APP_ID: Joi.string().when('FACEBOOK_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  FACEBOOK_APP_SECRET: Joi.string().when('FACEBOOK_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  FACEBOOK_CALLBACK_URL: Joi.string().when('FACEBOOK_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),

  // GitHub OAuth configuration
  GITHUB_ENABLED: Joi.boolean().default(false),
  GITHUB_CLIENT_ID: Joi.string().when('GITHUB_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  GITHUB_CLIENT_SECRET: Joi.string().when('GITHUB_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  GITHUB_CALLBACK_URL: Joi.string().when('GITHUB_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),

  // Apple OAuth configuration
  APPLE_ENABLED: Joi.boolean().default(false),
  APPLE_CLIENT_ID: Joi.string().when('APPLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  APPLE_TEAM_ID: Joi.string().when('APPLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  APPLE_KEY_ID: Joi.string().when('APPLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  APPLE_PRIVATE_KEY: Joi.string().when('APPLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  APPLE_CALLBACK_URL: Joi.string().when('APPLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),

  // Telegram Bot configuration
  TELEGRAM_BOT_TOKEN: Joi.string().optional(),
  TELEGRAM_ENABLED: Joi.boolean().default(false),
  TELEGRAM_LONG_POLLING: Joi.boolean().default(false),

  // Twilio SMS configuration
  TWILIO_ENABLED: Joi.boolean().default(false),
  TWILIO_ACCOUNT_SID: Joi.string().when('TWILIO_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  TWILIO_AUTH_TOKEN: Joi.string().when('TWILIO_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  TWILIO_FROM_NUMBER: Joi.string().when('TWILIO_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),

  // Expo push configuration (integrations/push).
  //
  // Optional on purpose, and there is no EXPO_PUSH_ENABLED to match
  // TWILIO_ENABLED: Expo's relay accepts unauthenticated sends for the
  // project a token belongs to, so push works out of the box with nothing
  // set here. The token only becomes required once "enhanced push
  // security" is switched on for the Expo account — at which point
  // ExpoPushService starts sending it as a bearer token. The store-wide
  // on/off switch is AppConfig.push_notifications_enabled, not an env
  // var, so it can be flipped without a redeploy.
  EXPO_ACCESS_TOKEN: Joi.string().allow('').optional(),

  // ─── Billing ──────────────────────────────────────────────────────────
  // Flouci (TND). Keys: Flouci developer portal → application.
  FLOUCI_ENABLED: Joi.boolean().default(false),
  FLOUCI_PUBLIC_KEY: Joi.string().when('FLOUCI_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  FLOUCI_PRIVATE_KEY: Joi.string().when('FLOUCI_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  FLOUCI_API_URL: Joi.string().default('https://developers.flouci.com'),
  FLOUCI_SESSION_TIMEOUT_SECS: Joi.number().integer().min(60).default(1200),

  // Stripe (USD/EUR). The webhook endpoint is BACKEND_URL/api/billing/webhooks/stripe.
  STRIPE_ENABLED: Joi.boolean().default(false),
  STRIPE_SECRET_KEY: Joi.string().when('STRIPE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  STRIPE_WEBHOOK_SECRET: Joi.string().when('STRIPE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  // Only for stripe-mock or a test double; leave unset in real environments.
  STRIPE_API_URL: Joi.string().allow('').optional(),

  // Where providers send the payer back; ?payment=<reference>&result=success|cancel
  // is appended. Fixed server-side so it can't be used as an open redirect.
  BILLING_RETURN_URL: Joi.string().allow('').default(''),
  BILLING_INVOICE_DUE_DAYS: Joi.number().integer().min(0).default(7),
  // Days a renewal can stay unpaid (past_due, still entitled) before the
  // subscription expires.
  SUBSCRIPTION_GRACE_DAYS: Joi.number().integer().min(0).default(7),

  // ─── Helpdesk ─────────────────────────────────────────────────────────
  HELPDESK_MAX_OPEN_PER_CUSTOMER: Joi.number().integer().min(1).default(5),
  HELPDESK_MAX_OPEN_PER_AGENT: Joi.number().integer().min(1).default(20),
  // Resolved tickets untouched this long are closed (0 = never).
  HELPDESK_AUTO_CLOSE_DAYS: Joi.number().integer().min(0).default(7),
  // How long after resolving/closing a customer may reopen.
  HELPDESK_REOPEN_DAYS: Joi.number().integer().min(0).default(14),
});
