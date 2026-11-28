import type { ReactNode } from "react";
import {
  Clock,
  Fingerprint,
  Globe,
  MonitorSmartphone,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import { StatusPill } from "@/components/ui";
import type { TeamSession } from "../api";
import { StatusActiveIcon, StatusDeviceIcon, StatusInactiveIcon } from "@/assets/svg";

/** Full timestamp — a session detail is exactly where the time of day
 * matters, unlike the list where a date alone is enough. */
function formatDateTime(value: string | null | undefined): string {
  if (!value) return "Inconnue";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Inconnue";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Mirrors SESSION_SCOPE on the backend (sessions/types/session.types.ts)
// and the labels used in SessionsPage's own scope filter — kept as a plain
// map rather than reusing the raw value so older sessions predating the
// fix (silently stored as null) still read as something explicable rather
// than a blank/raw string.
function formatSessionScope(scope: string | null): string {
  if (scope === "backoffice") return "Back-office";
  if (scope === "storefront") return "Espace client";
  return "Non précisée";
}

/** "il y a 3 minutes" style hint next to an absolute timestamp — the
 * absolute value is the record, this is the one you actually read. */
function formatRelative(value: string | null | undefined): string | null {
  if (!value) return null;
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return null;

  const seconds = Math.round((Date.now() - then) / 1000);
  if (seconds < 60) return "à l'instant";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.round(hours / 24);
  return `il y a ${days} j`;
}

/** The raw UA string is the record of truth, but it's unreadable at a
 * glance — so the recognisable browser/OS is surfaced above it and the
 * full string kept below, rather than replacing one with the other. */
function describeUserAgent(userAgent: string | null): string | null {
  if (!userAgent) return null;

  // The staff app's own UA, which none of the browser patterns below can
  // match: "ToutEstCasaHub/1.0.0 (Android 14; SM-G991B)". Read first, so a
  // phone reports the app, its build and the handset instead of falling
  // through to a bare "Android" with everything else discarded.
  const nativeApp =
    /^ToutEstCasaHub\/(\S+)\s*\(([^;)]+);\s*([^)]+)\)/.exec(userAgent);

  if (nativeApp) {
    const [, version, os, model] = nativeApp;
    return [`Cho9chmen Hub ${version}`, os.trim(), model.trim()]
      .filter(Boolean)
      .join(" · ");
  }

  const browser =
    /Edg\//.test(userAgent) ? "Edge"
    : /OPR\//.test(userAgent) ? "Opera"
    : /Chrome\//.test(userAgent) ? "Chrome"
    : /Safari\//.test(userAgent) && !/Chrome\//.test(userAgent) ? "Safari"
    : /Firefox\//.test(userAgent) ? "Firefox"
    : null;

  const os =
    /Windows NT 10/.test(userAgent) ? "Windows"
    : /Windows/.test(userAgent) ? "Windows"
    : /Android/.test(userAgent) ? "Android"
    : /iPhone|iPad|iPod/.test(userAgent) ? "iOS"
    : /Mac OS X/.test(userAgent) ? "macOS"
    : /Linux/.test(userAgent) ? "Linux"
    : null;

  if (!browser && !os) return null;
  return [browser, os].filter(Boolean).join(" · ");
}

function Row({
  label,
  children,
  mono = false,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-border py-2.5 last:border-b-0 sm:flex-row sm:items-baseline sm:gap-4">
      <dt className="w-full shrink-0 text-body-sm text-foreground-secondary sm:w-48">
        {label}
      </dt>
      <dd
        className={
          mono
            ? "min-w-0 break-all font-mono text-caption text-foreground"
            : "min-w-0 break-words text-body-sm text-foreground"
        }
      >
        {children}
      </dd>
    </div>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-border bg-white p-5">
      <h2 className="flex items-center gap-2 text-body-lg font-semibold text-primary">
        {icon}
        {title}
      </h2>
      <dl className="flex flex-col">{children}</dl>
    </section>
  );
}

/** Everything stored on one session row, in full.
 *
 * The detail route used to show only the member header and a table of
 * that member's *other* sessions — the session actually clicked was never
 * displayed. This is that missing view: every real column on the Session
 * entity, including the ones the list has no room for (fingerprint,
 * scope, revocation reason, meta_data).
 */
export function SessionDetailsCard({
  session,
  isCurrent = false,
}: {
  session: TeamSession;
  isCurrent?: boolean;
}) {
  const uaSummary = describeUserAgent(session.user_agent);
  const lastActivityRelative = formatRelative(session.last_activity_at);
  // Promoted into "Appareil" below, so it is excluded here rather than
  // appearing a second time under its raw key.
  const deviceName =
    typeof session.meta_data?.device_name === "string"
      ? session.meta_data.device_name
      : null;
  const metaEntries = Object.entries(session.meta_data ?? {}).filter(
    ([key]) => key !== "device_name",
  );

  return (
    <div className="flex flex-col gap-4">
      <Section
        title="État"
        icon={
          session.is_active ? (
            <ShieldCheck className="size-4.5" />
          ) : (
            <ShieldX className="size-4.5" />
          )
        }
      >
        <Row label="Statut">
          <span className="flex flex-wrap items-center gap-2">
            <StatusPill tone={session.is_active ? "success" : "neutral"} icon={session.is_active ? StatusActiveIcon : StatusInactiveIcon}>
              {session.is_active ? "Active" : "Terminée"}
            </StatusPill>
            {isCurrent && (
            <StatusPill tone="info" icon={StatusDeviceIcon}>
              Session actuelle
            </StatusPill>
          )}
          </span>
        </Row>
        <Row label="Identifiant">#{session.id}</Row>
        <Row label="Portée">{formatSessionScope(session.scope)}</Row>
        {!session.is_active && (
          <>
            <Row label="Terminée le">{formatDateTime(session.revoked_at)}</Row>
            <Row label="Raison">{session.revoke_reason ?? "Non précisée"}</Row>
          </>
        )}
      </Section>

      <Section title="Appareil" icon={<MonitorSmartphone className="size-4.5" />}>
        {/* First row of the section: this is the one line that tells a
            staff member whether the session is their own phone. Only the
            app reports it — a browser has nothing equivalent to send. */}
        <Row label="Nom de l'appareil">
          {deviceName ?? "Non communiqué par ce client"}
        </Row>
        <Row label="Type d'appareil">{session.device_type ?? "Inconnu"}</Row>
        <Row label="Navigateur / système">{uaSummary ?? "Inconnu"}</Row>
        <Row label="User agent" mono>
          {session.user_agent ?? "Navigateur inconnu"}
        </Row>
      </Section>

      <Section title="Réseau & identification" icon={<Globe className="size-4.5" />}>
        <Row label="Adresse IP" mono>
          {session.ip_address ?? "Adresse inconnue"}
        </Row>
        <Row label="Empreinte d'appareil" mono>
          <span className="inline-flex items-center gap-1.5">
            <Fingerprint className="size-3.5 shrink-0 text-foreground-muted" />
            {session.device_fingerprint ?? "Appareil non identifié"}
          </span>
        </Row>
      </Section>

      <Section title="Horodatage" icon={<Clock className="size-4.5" />}>
        <Row label="Créée le">{formatDateTime(session.created_at)}</Row>
        <Row label="Dernière activité">
          {formatDateTime(session.last_activity_at)}
          {lastActivityRelative && (
            <span className="ml-2 text-caption text-foreground-muted">
              ({lastActivityRelative})
            </span>
          )}
        </Row>
        <Row label="Dernière mise à jour">{formatDateTime(session.updated_at)}</Row>
      </Section>

      {/* Only rendered when there's something in it — an empty
          "Informations complémentaires" card would just be noise. */}
      {metaEntries.length > 0 && (
        <Section
          title="Informations complémentaires"
          icon={<Fingerprint className="size-4.5" />}
        >
          {metaEntries.map(([key, value]) => (
            <Row key={key} label={key} mono>
              {typeof value === "object" && value !== null
                ? JSON.stringify(value)
                : String(value)}
            </Row>
          ))}
        </Section>
      )}
    </div>
  );
}
