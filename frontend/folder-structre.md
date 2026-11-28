## Folder structure

> This is an **example structure** based on the current architecture.  
> It is **not complete yet** and will evolve as more storefront and backoffice modules are added.

```text
frontend/
│
├── app/
│  ├── assets/
│  │  ├── fonts/
│  │  ├── images/
│  │  ├── svg/
│  │  └── index.ts
│  │
│  ├── components/
│  │  ├── ui/
│  │  │  ├── Button.tsx
│  │  │  ├── Input.tsx
│  │  │  ├── Card.tsx
│  │  │  ├── Badge.tsx
│  │  │  ├── Modal.tsx
│  │  │  ├── Spinner.tsx
│  │  │  └── index.ts
│  │  │
│  │  └── common/
│  │     ├── AppImage.tsx
│  │     ├── ErrorPage.tsx
│  │     └── index.ts
│  │
│  ├── features/
│  │  │
│  │  │  # Domains here at the top are genuinely shared: their api.ts/
│  │  │  # hooks.ts serve both storefront and backoffice pages against the
│  │  │  # same backend resource (an order is an order either way). Moving
│  │  │  # one of these under storefront/ or backoffice/ would mean either
│  │  │  # breaking the other side's imports or duplicating the module —
│  │  │  # so it stays flat, and only a domain one area never touches
│  │  │  # moves under that area's own folder below.
│  │  ├── auth/
│  │  │  ├── api.ts
│  │  │  ├── hooks.ts
│  │  │  ├── schema.ts
│  │  │  └── components/
│  │  ├── orders/
│  │  ├── products/
│  │  ├── customers/          # (customer accounts — not the backoffice
│  │  │                       #  Customers section, see backoffice/customers)
│  │  ├── carts/
│  │  ├── categories/
│  │  ├── brands/
│  │  ├── config/
│  │  ├── media/
│  │  ├── search/
│  │  ├── ... (every other domain both areas read/write the same way)
│  │  │
│  │  ├── storefront/
│  │  │  ├── components/      # storefront-only UI, no matching domain
│  │  │  ├── account/         # customer-facing account pages' own logic
│  │  │  ├── addresses/
│  │  │  ├── checkout/
│  │  │  ├── contact/
│  │  │  ├── onboarding/
│  │  │  └── wishlist/
│  │  │
│  │  └── backoffice/
│  │     ├── components/      # admin-only UI (DataTable, AdminSideBar…)
│  │     ├── customers/       # the Customers *section* — CRM-ish detail
│  │     │                    # (segments, notes) the storefront never sees
│  │     ├── ads/
│  │     ├── analytics/
│  │     ├── api-keys/
│  │     ├── attributes/
│  │     ├── badges/
│  │     ├── catalog/
│  │     ├── content/
│  │     ├── discount/
│  │     ├── gift-cards/
│  │     ├── inventory/
│  │     ├── location/
│  │     ├── marketing/
│  │     ├── notifications/
│  │     ├── payments/
│  │     ├── short-links/
│  │     ├── suppliers/
│  │     ├── tax-rules/
│  │     └── team-role/
│  │
│  ├── layouts/
│  │  ├── RootLayout.tsx
│  │  ├── StorefrontLayout.tsx
│  │  ├── StorefrontAuthLayout.tsx
│  │  ├── BackofficeLayout.tsx
│  │  ├── BackofficeAuthLayout.tsx
│  │  └── index.ts
│  │
│  ├── lib/
│  │  ├── axios.ts
│  │  ├── queryClient.ts
│  │  ├── i18n.ts
│  │  ├── utils.ts
│  │  └── hooks/
│  │     └── useLanguage.ts
│  │
│  ├── locales/
│  │  ├── en.json
│  │  ├── fr.json
│  │  └── ar.json
│  │
│  ├── pages/
│  │  ├── storefront/
│  │  │  ├── home.tsx
│  │  │  ├── auth/
│  │  │  │  ├── login.tsx
│  │  │  │  ├── register.tsx
│  │  │  │  └── forgot-password.tsx
│  │  │  ├── account/
│  │  │  ├── brands/
│  │  │  ├── cart/
│  │  │  ├── categories/
│  │  │  ├── product/
│  │  │  ├── search/
│  │  │  └── store/
│  │  │
│  │  ├── backoffice/
│  │  │  ├── auth/
│  │  │  │  ├── login.tsx
│  │  │  │  └── forgot-password.tsx
│  │  │  ├── overview/
│  │  │  ├── orders/
│  │  │  └── customers/
│  │  │
│  │  └── errors/
│  │     ├── not-found.tsx
│  │     ├── forbidden.tsx
│  │     └── server-error.tsx
│  │
│  ├── store/
│  │  ├── app.store.ts
│  │  └── ui.store.ts
│  │
│  ├── types/
│  │  ├── api.ts
│  │  └── index.ts
│  │
│  ├── app.css
│  ├── providers.tsx
│  ├── root.tsx
│  ├── routes.ts
│  └── env.d.ts
│
├── public/
├── .env*
├── vite.config.ts
├── react-router.config.ts
├── tsconfig.json
└── package.json
```

### Notes

- This structure is **domain-first**: `storefront` and `backoffice` are the two main application areas.
- `pages/` contains route entry files, while `features/` contains business logic, hooks, schemas, API helpers, and feature-specific components.
- Under `features/`, a domain moves under `storefront/` or `backoffice/` only when that area is the *only* one that ever imports it. `auth`, `orders`, `products` and the rest of the folders at the top of `features/` are read and written by both areas against the same backend resource — forcing one of those under a single area would mean duplicating its api.ts/hooks.ts, which is worse than a flat folder. When adding a new domain, check where it's actually imported from before deciding where it lives; don't move an existing shared one just to tidy the top level.
- Two names exist on both sides on purpose and are not the same thing: `features/customers/` is the shared customer-account domain (used by storefront account pages and by the backoffice for basic lookups), while `features/backoffice/customers/` is the backoffice's own Customers *section* (segments, notes, CRM-ish detail the storefront never shows). Same reasoning could apply to any other name that turns out to need both a shared and an area-only half.
- `layouts/` reflects the current route shells:
  - `RootLayout.tsx`
  - `StorefrontLayout.tsx`
  - `StorefrontAuthLayout.tsx`
  - `BackofficeLayout.tsx`
  - `BackofficeAuthLayout.tsx`

### Important

This is still an **example structure**, not the final one.  
Some folders will grow, split, or move as the storefront and backoffice domains become more complete.
