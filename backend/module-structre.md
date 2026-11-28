# Module Structure Guide

Use a **domain -> subdomain** layout under `src/modules/`. Keep the top level limited to domains, and let each feature live in its own subfolder below that domain.

## Rules

1. Keep only domains at `src/modules/`.
2. Put each feature module inside its matching domain folder.
3. Allow one more level only when a domain naturally contains subdomains.
4. Keep shared utilities, decorators, middleware, and constants outside `modules/`.

## Current structure

```txt
src/
  common/            shared decorators, guards, filters, interceptors, services, utils
  config/            env validation (Joi) and provider config (oauth.config.ts)
  database/          datasource, base entities, transformers, migrations, seed
  i18n/              translation resources (en, fr) + generated types
  modules/
    identity/
      admin-activity-log/   audit trail of staff actions (@AuditLog)
      auth/                 login, register, refresh, 2FA (email/TOTP/Telegram), password flows
      invitation/           email invitations (token links), accept/decline, backoffice list
      oauth/                Google, Facebook, GitHub, Apple (+ mobile id-token sign-in)
      organization/         customer tenants: members, org roles, creation requests, OrganizationGuard
      sessions/             device sessions, revocation
      system-log/           request log reader (Winston rotated files)
      teams/                teams and team memberships
      users/                users, roles, settings, addresses, onboarding
    billing/              invoices, payments (Flouci, Stripe), plans & invoice-based subscriptions
      invoices/ payments/ subscriptions/   for users and organizations (PAYER_TYPE)
    helpdesk/             support tickets, team queues, SLA policies, internal notes, attachments
    integrations/
      email/                BullMQ email queue, Handlebars templates, SMTP profiles
      push/                 Expo push devices and queue
      redis/                Redis client + pub/sub
      sms/                  SMS queue (Twilio provider)
      telegram/             Telegram bot for 2FA OTP delivery
      turnstile/            Cloudflare Turnstile verification
    platform/
      activity-log/         per-record timeline
      api-access/           API keys for partners + /external/v1 surface
      app-config/           runtime settings (security, maintenance, channels)
      files/                S3/MinIO storage, signed URLs, thumbnails
      notification/         in-app (SSE), email, SMS and push notifications
      realtime/             Socket.IO gateway example (Redis adapter, handshake auth)
      service-status/       health of every external dependency
```

## Adding a domain

Business features go in their own domain folder, e.g.:

```txt
modules/
  billing/
    invoices/
      dto/
      entities/
      pagination/
      types/
      invoices.controller.ts
      invoices.module.ts
      invoices.service.ts
```

Then:

- register the module in `app.module.ts` and its entities in the TypeORM `entities` list;
- add a resource to `RESSOURCE` (`modules/identity/auth/types/auth.types.ts`) and grant it to roles in `src/database/seed/data/roles.json`;
- add notification types to `NOTIFICATION_TEMPLATES_TYPES` / `NotificationPayloadMap` if the feature notifies anyone;
- add error codes to `src/common/errors/error-codes.ts` for refusals a client must explain.

## Supporting folders and root-level files

- `src/common/` for shared decorators, guards, filters, middleware, utilities, and cross-cutting services
- `src/config/` for environment and provider configuration, such as `env.config.ts` and `oauth.config.ts`
- `src/database/` for database bootstrap and persistence infrastructure:
  - `datasource.ts` for the TypeORM CLI (migrations)
  - `base.entity.ts` for shared entity base classes
  - `transformers.ts` for value transformation helpers
  - `migrations/` for generated migrations
  - `seed/` for seed scripts and initial data (roles, teams, users)
- `src/i18n/` for translation resources and generated locale files
- Root-level files such as `docker-compose.*.yml`, `package.json`, `tsconfig.json`, `nest-cli.json`, `webpack-hmr.config.js`, and `biome.jsonc` stay outside `src/` because they are tooling or infrastructure concerns
