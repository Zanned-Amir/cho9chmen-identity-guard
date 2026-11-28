import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
} from "react-router";
import { SearchX, TriangleAlert } from "lucide-react";
import { ErrorPage } from "@/components/common/ErrorPage";
import type { Route } from "./+types/root";
import { Providers } from "./providers";
import { buildMeta } from "@/lib/seo";
import "@/app.css";
// Browsers cache a favicon far more stubbornly than a normal asset — often
// ignoring Cache-Control altogether — so swapping the file in place (same
// URL) can leave a visitor's tab showing the old icon indefinitely, with
// nothing server-side able to fix it. A version query string sidesteps
// that: a different URL is a cache miss by definition. Bump this whenever
// the favicon art actually changes; leave it alone otherwise.
const FAVICON_VERSION = "6";

export const links: Route.LinksFunction = () => [
  // Favicons, largest declaration first so a browser that understands SVG
  // takes the crisp one and everything else falls back down the list.
  // The .ico is last on purpose: it exists for old browsers and Windows
  // shortcuts, and naming it first makes some of them stop looking.
  { rel: "icon", href: `/favicon.svg?v=${FAVICON_VERSION}`, type: "image/svg+xml" },
  // 192, 96 and 48 are there for search engines: Google asks for a
  // favicon whose size is a multiple of 48px and upscales anything
  // smaller, which is what left the icon a smudge in its results.
  {
    rel: "icon",
    href: `/favicon-192.png?v=${FAVICON_VERSION}`,
    type: "image/png",
    sizes: "192x192",
  },
  {
    rel: "icon",
    href: `/favicon-96.png?v=${FAVICON_VERSION}`,
    type: "image/png",
    sizes: "96x96",
  },
  {
    rel: "icon",
    href: `/favicon-48.png?v=${FAVICON_VERSION}`,
    type: "image/png",
    sizes: "48x48",
  },
  {
    rel: "icon",
    href: `/favicon-32.png?v=${FAVICON_VERSION}`,
    type: "image/png",
    sizes: "32x32",
  },
  {
    rel: "icon",
    href: `/favicon-16.png?v=${FAVICON_VERSION}`,
    type: "image/png",
    sizes: "16x16",
  },
  {
    rel: "apple-touch-icon",
    href: `/apple-touch-icon.png?v=${FAVICON_VERSION}`,
    sizes: "180x180",
  },
  {
    rel: "icon",
    href: `/favicon.ico?v=${FAVICON_VERSION}`,
    sizes: "48x48 32x32 16x16",
  },
  { rel: "manifest", href: "/site.webmanifest" },

  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap",
  },
];

/**
 * The site-wide defaults.
 *
 * A route that exports its own `meta()` replaces this entirely — React
 * Router takes the closest match rather than merging — so these are what
 * a page without meta gets, and the floor everything else builds on.
 *
 * That is why it matters that this is not empty: before, a route with no
 * meta rendered no title at all, and the browser showed the URL.
 */
export function meta() {
  return buildMeta({
    title: "Cho9chmen",
    description:
      "Art de la table, décoration et parfum d'intérieur. Tout pour la maison, livré partout en Tunisie.",
    // No canonical here. A route without its own meta inherits this one,
    // and a canonical of "/" made every such page (sign-in, account, order
    // pages) tell search engines it was the home page.
  });
}

export function Layout({ children }: { children: React.ReactNode }) {
  // Backoffice controls are denser than the storefront's (see app.css). The
  // preview pages render the storefront, so they keep its sizes.
  const { pathname } = useLocation();
  const surface =
    pathname.startsWith("/backoffice") && !pathname.startsWith("/backoffice/preview")
      ? "backoffice"
      : "storefront";

  return (
    <html lang="fr" data-surface={surface}>
      <head>
        <meta charSet="utf-8" />
        {/* viewport-fit=cover makes env(safe-area-inset-bottom) non-zero on
            notched phones, which the storefront's bottom tab bar pads for. */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <Meta />
        <Links />
      </head>
      <body>
        <Providers>{children}</Providers>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

/**
 * Root error boundary — the last line for anything a route throws.
 *
 * Without one, React Router falls back to its own bare stack-trace page:
 * no chrome, no branding, and in production a blank screen. That was the
 * behaviour for every thrown 404 and every unhandled loader error on the
 * storefront.
 *
 * A 404 gets the real "page introuvable" treatment; anything else is
 * reported as a generic failure. The stack is rendered only outside
 * production — it's useful locally and is exactly what you don't want
 * leaking to a customer.
 */
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const isRouteError = isRouteErrorResponse(error);
  const status = isRouteError ? error.status : 500;
  const isNotFound = status === 404;

  const title = isNotFound ? "Page introuvable" : "Une erreur est survenue";
  const description = isNotFound
    ? "Cette page n'existe pas ou a été déplacée."
    : "Quelque chose s'est mal passé de notre côté. Réessayez dans un instant.";

  const stack =
    !import.meta.env.PROD && error instanceof Error ? error.stack : null;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background-subtle px-4 py-16">
      <ErrorPage
        variant={isNotFound ? "404" : "500"}
        icon={isNotFound ? SearchX : TriangleAlert}
        code={String(status)}
        title={title}
        description={description}
        primaryLabel="Retour à l'accueil"
        secondaryLabel="Page précédente"
        onPrimaryAction={() => {
          window.location.href = "/";
        }}
        onSecondaryAction={() => window.history.back()}
      />

      {stack && (
        <pre className="max-w-3xl overflow-x-auto rounded-xl bg-background-inverse p-4 text-caption text-white/80">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
