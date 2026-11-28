/**
 * What a developer needs to know about one external dependency.
 *
 * Two questions, kept apart because they have different answers and
 * different fixes:
 *
 * - `configured` — does this environment have what the service needs?
 *   Read from config, instant, and never wrong.
 * - `reachable` — does it answer right now? A real call, so it can be
 *   slow, and it can be null when we did not ask.
 *
 * Conflating them makes an outage confusing: "not working"
 * covers both a missing token and a provider that is down, and only one
 * of those is fixed by editing an env file.
 */
export type ServiceState =
  | 'ok'
  | 'degraded'
  | 'down'
  | 'unconfigured'
  | 'disabled';

export interface ServiceStatus {
  key: string;
  label: string;
  /** Which part of the system stops working when this one does. */
  group: 'core' | 'messaging' | 'storage';
  state: ServiceState;
  /** Whether the environment holds credentials for it. */
  configured: boolean;
  /** Null when no live check was run — not the same as "it failed". */
  reachable: boolean | null;
  /** One line an engineer can act on. Never a raw stack trace. */
  detail: string;
  /** How long the live check took, when one ran. */
  latency_ms: number | null;
  /** Whether this shop has deliberately switched it off. */
  required: boolean;
}

export interface ServiceStatusReport {
  checked_at: string;
  services: ServiceStatus[];
}
