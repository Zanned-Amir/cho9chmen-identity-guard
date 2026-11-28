# Backend starter template

NestJS 11 + TypeORM + PostgreSQL + Redis/BullMQ + MinIO/S3 + Mailpit + Swagger/Scalar + Docker.

A production-ready base for a backend with a backoffice and a customer-facing app: authentication, users, roles and permissions, teams, OAuth, notifications, files, API keys and runtime settings are already in place. Business domains live under `src/modules/<domain>/<subdomain>/`; Cho9chmen's guard is in `src/modules/security/shield/`.

## What's included

**Identity**
- Auth with two login scopes, customer (`/auth/c/*`) and backoffice (`/auth/h/*`), using cookies or Bearer tokens, rotating refresh tokens and reuse detection
- 2FA by email OTP, TOTP (authenticator app) or Telegram, plus a backoffice-wide enforcement switch
- Email verification, forgot/reset password (link or OTP), change email, forced password change, and a send cooldown on every endpoint that emails
- New-device login alerts and per-device sessions with revoke / revoke all
- OAuth: Google, Facebook, GitHub and Apple, plus mobile ID-token sign-in
- Users: roles with levels and scopes, suspension, soft delete and trash, invitations, addresses, settings and preferences, onboarding state
- Teams and team memberships (lead/member)
- Admin audit log (`@AuditLog`) and a system-log reader over the Winston rotated files

**Integrations**
- Email: BullMQ queue, Handlebars templates in en/fr, live/test SMTP profiles, inline or hosted images
- SMS (Twilio), Expo push, and a Telegram bot for 2FA codes
- Redis (cache plus pub/sub), and Cloudflare Turnstile on public forms

**Platform**
- App config: runtime settings cached in memory and reloaded across instances over Redis pub/sub. Covers security (2FA, password policy, session length, Turnstile), maintenance mode, and kill switches for each notification channel
- Notifications: in-app over SSE, plus email, SMS and push, routed by role scope
- Files: S3/MinIO/RustFS storage, signed URLs, optional CloudFront signing, WebP thumbnails
- API keys for partners: hashed keys, grants per resource, IP allowlist, rate limiting and usage metering. The example endpoint is `GET /api/external/v1/status`
- Service status for DB, Redis, SMTP, storage and Turnstile (`GET /api/developer/service-status`)
- Guards for maintenance mode, a backoffice IP allowlist and a pre-prod access allowlist

## Getting started

```bash
# 1. infrastructure (Postgres, Redis, Mailpit, MinIO) — every value has a default
docker compose -f docker-compose.dev.yml up -d

# 2. app config
cp .env.dev .env          # then edit what you need (see comments inside)

# 3. install, seed, run
npm install
npm run seed              # roles, teams and demo users
npm run start:dev
```

- API: http://localhost:3000/api
- Swagger: http://localhost:3000/api/docs, and Scalar: http://localhost:3000/api/scaler (both off in production)
- Mailpit: http://localhost:8025, and MinIO console: http://localhost:9001 (`admin` / `admin20252026`)

Create the bucket named in `S3_BUCKET` (default `backend`) in the MinIO console before uploading files.

### Demo accounts (`src/database/seed/data/users.json`)

| Email | Password | Role |
| --- | --- | --- |
| super@example.com | Super@123456 | super_admin |
| admin@example.com | Admin@123456 | admin |
| user@example.com | User@123456 | user |

They're marked `is_test`, so they're never created when `NODE_ENV=production`.

Backoffice 2FA is on by default, and the code is sent by email to Mailpit. Switch it off in `PATCH /api/config/security` if you don't want it.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run start:dev` | Webpack HMR dev server |
| `npm run build` / `start:prod` | Production build and run |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` / `format` | Biome |
| `npm run seed [-- --force]` | Seed roles, teams and users (`--force` re-syncs roles and teams for existing users) |
| `npm run seed:roles` | Re-sync role permissions from `roles.json` |
| `npm run seed:list-roles` / `seed:list-users` | Inspect seeded data |
| `npm run migration:generate -- src/database/migrations/Name` | Generate a migration from entity changes |
| `npm run migration:run` / `migration:revert` / `migration:show` | Manage migrations |

## Database schema

- Dev: `DATABASE_SYNCHRONIZE=auto` syncs the schema from the entities (on unless `NODE_ENV=production`).
- Production: synchronize is off. `src/database/migrations/*-InitialSchema.ts` creates the full schema, so run `npm run migration:run` before the first start, and generate a new migration for every entity change.

## Permissions

Permissions are `resource:action` strings (`users:read`, `config:manage`, and so on). Resources are listed in `RESSOURCE` (`src/modules/identity/auth/types/auth.types.ts`), and each role's grants live in `src/database/seed/data/roles.json`. Protect a route with:

```ts
@Permissions([{ resource: RESSOURCE.users, actions: [ACTION.read] }])
```

Routes are private by default. Opt out with `@Public()`.

## Docker (production)

`docker-compose.prod.yml` runs the infrastructure with no defaults, so every required variable must be set. `docker-compose.mailcatcher.yml` is an opt-in Mailpit overlay for staging. See `.env.docker.example` for the variables Compose reads.
