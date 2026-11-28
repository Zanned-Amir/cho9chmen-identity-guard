export const SITE_NAME = "Cho9chmen";

/** A separator followed by the brand at the end of a title, in any case:
 * "Livraison — Cho9chmen", "Livraison | Cho9chmen". */
const TRAILING_BRAND = /\s*[—–|·:-]\s*tout\s+est\s+casa\s*$/i;

/** Falls back to the pre-prod host so a build without the variable still
 * emits absolute URLs — a relative canonical or og:image is ignored by
 * every crawler, which is worse than a slightly wrong host. */
export const SITE_URL = (
  import.meta.env.VITE_SITE_URL ?? "https://dev.cho9chmen.tn"
).replace(/\/$/, "");

export interface SeoInput {
  /** Page title without the site name; the site name is appended here so
   * every page reads the same way in a search result. */
  title: string;
  description?: string | null;
  /** Path or absolute URL. Made absolute either way. */
  path?: string;
  image?: string | null;
  /** "product" for a product page, "article" for a blog post. Anything
   * else is a website page. */
  type?: "website" | "product" | "article";
  /** Keeps a page out of the index: search results, filtered listings,
   * anything private or duplicated. */
  noIndex?: boolean;
  /** Extra tags a page needs on top of the common set — product price and
   * availability, an article's publish date. */
  extra?: Record<string, string | number | undefined | null>;
  /** schema.org structured data, rendered as JSON-LD. */
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

function absolute(pathOrUrl?: string | null): string | undefined {
  if (!pathOrUrl) return undefined;
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

/** Google truncates descriptions around 160 characters; cutting on a word
 * boundary keeps the tail readable instead of ending mid-syllable. */
function clamp(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 60 ? lastSpace : max).trimEnd()}…`;
}

/**
 * The meta tags every storefront page needs, in one place.
 *
 * React Router calls `meta()` during SSR, so what this returns is in the
 * HTML a crawler receives. That is the whole point: a social scraper never
 * runs JavaScript, so a title set from a component effect does not exist
 * as far as it is concerned.
 *
 * Open Graph and Twitter cards are emitted together because they are read
 * by different platforms and neither falls back to the other.
 */
export function buildMeta({
  title,
  description,
  path,
  image,
  type = "website",
  noIndex = false,
  extra,
  jsonLd,
}: SeoInput) {
  // The tab shows the page's own name and nothing else ("Carrières"),
  // never a brand suffix. A title stored with the brand appended after a
  // separator ("Carrières — Cho9chmen") has it removed, whatever the
  // database holds.
  const fullTitle = title.replace(TRAILING_BRAND, "").trim() || SITE_NAME;
  const desc = description ? clamp(description) : undefined;
  const url = absolute(path);
  const img = absolute(image);

  const tags: Record<string, unknown>[] = [
    { title: fullTitle },
    { property: "og:title", content: fullTitle },
    { property: "og:type", content: type === "product" ? "product" : type },
    { property: "og:site_name", content: SITE_NAME },
    { name: "twitter:card", content: img ? "summary_large_image" : "summary" },
    { name: "twitter:title", content: fullTitle },
  ];

  if (desc) {
    tags.push(
      { name: "description", content: desc },
      { property: "og:description", content: desc },
      { name: "twitter:description", content: desc },
    );
  }

  if (url) {
    tags.push(
      { property: "og:url", content: url },
      // Canonical belongs in <link>, not <meta>; React Router's meta
      // export supports the tagName escape hatch for exactly this.
      { tagName: "link", rel: "canonical", href: url },
    );
  }

  if (img) {
    tags.push(
      { property: "og:image", content: img },
      { name: "twitter:image", content: img },
    );
  }

  if (noIndex) {
    tags.push({ name: "robots", content: "noindex, follow" });
  }

  for (const [name, content] of Object.entries(extra ?? {})) {
    if (content === undefined || content === null || content === "") continue;
    tags.push({ property: name, content: String(content) });
  }

  for (const item of Array.isArray(jsonLd) ? jsonLd : jsonLd ? [jsonLd] : []) {
    tags.push({ "script:ld+json": item });
  }

  return tags;
}

/**
 * What to show when the record behind a page could not be loaded.
 *
 * Explicitly `noindex`: a 404 that returns a normal title still gets
 * indexed by some crawlers, and a search result pointing at "Produit
 * introuvable" is worse than no result at all.
 */
export function notFoundMeta(what: string) {
  return buildMeta({
    title: `${what} introuvable`,
    description: `Cette page n'existe pas ou n'est plus disponible.`,
    noIndex: true,
  });
}

/**
 * For pages that must stay out of search results: sign-in, account,
 * checkout steps, admin screens. No canonical on purpose, so a private page
 * can no longer inherit the home page's and claim to be it.
 */
export function privateMeta(title = SITE_NAME) {
  return buildMeta({ title, noIndex: true });
}

/** An absolute URL on this site, for structured data. */
export function absoluteUrl(path: string): string {
  return absolute(path) ?? SITE_URL;
}

/**
 * A storage URL without its signature. Presigned links expire after 15
 * minutes, far sooner than a crawler or a share preview caches them; the
 * bucket serves the same object unsigned.
 */
export function stableImageUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const query = url.indexOf("?");
  return query === -1 ? url : url.slice(0, query);
}

/** False on pre-production and local builds, which must never be indexed
 * alongside the real site. */
export function isIndexableSite(): boolean {
  const host = new URL(SITE_URL).hostname;
  return (
    !/^(dev|staging|preprod)\./.test(host) &&
    host !== "localhost" &&
    host !== "127.0.0.1"
  );
}

/** schema.org BreadcrumbList for a trail of pages, home first. */
export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/**
 * A barcode as a globally valid GTIN, or null.
 *
 * Search Console rejects a GTIN on two separate grounds and the messages
 * read almost the same, so both are checked here:
 *
 * - "Code GTIN non valide" — the check digit does not match. Every GTIN
 *   ends in a mod-10 digit computed from the rest, so a typo or a made-up
 *   number is detectable without a lookup.
 * - "Ce code GTIN n'est pas valide dans le monde entier" — the number is
 *   arithmetically fine but sits in a restricted range. GS1 reserves
 *   020-029 and 040-049 for in-store use and 200-299 for restricted
 *   distribution, so those identify a product inside one shop's own
 *   system and mean nothing to anyone else.
 *
 * Returning null is the point: no identifier at all is a recommendation
 * to ignore, while a wrong one is an error against the page.
 */
export function toValidGtin(barcode: string | null | undefined): string | null {
  if (!barcode) return null;

  const digits = barcode.replace(/\D/g, "");
  if (![8, 12, 13, 14].includes(digits.length)) return null;

  // Mod 10: weights alternate 3 and 1 from the right, excluding the
  // check digit itself.
  const body = digits.slice(0, -1);
  const check = Number(digits.at(-1));

  const sum = body
    .split("")
    .reverse()
    .reduce(
      (total, digit, index) =>
        total + Number(digit) * (index % 2 === 0 ? 3 : 1),
      0,
    );

  if ((10 - (sum % 10)) % 10 !== check) return null;

  if (digits.length === 13) {
    const prefix = Number(digits.slice(0, 3));
    const restricted =
      (prefix >= 20 && prefix <= 29) ||
      (prefix >= 40 && prefix <= 49) ||
      (prefix >= 200 && prefix <= 299);
    if (restricted) return null;
  }

  return digits;
}

/**
 * The URL of one page of a listing, keeping whatever else is in the
 * query.
 *
 * Exists so pagination can be links rather than buttons: a crawler does
 * not press buttons, so a catalogue paginated with them stops at page
 * one. Page 1 drops the parameter rather than writing `page=1`, so the
 * first page has exactly one URL.
 */
export function pageHrefFor(
  searchParams: URLSearchParams,
  page: number,
): string {
  const next = new URLSearchParams(searchParams);
  if (page <= 1) next.delete("page");
  else next.set("page", String(page));
  const query = next.toString();
  return query ? `?${query}` : "";
}
