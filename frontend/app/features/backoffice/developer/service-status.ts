import type { ComponentType, SVGProps } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import {
  StatusCarrierIssueIcon,
  StatusInfoIcon,
  StatusOrderCancelledIcon,
  StatusOrderConfirmedIcon,
  StatusPausedIcon,
} from "@/assets/svg";

interface Envelope<T> {
  data: T;
}
const unwrap = <T,>(promise: Promise<{ data: Envelope<T> }>) =>
  promise.then((response) => response.data.data);

export type ServiceState =
  | "ok"
  | "degraded"
  | "down"
  | "unconfigured"
  | "disabled";

export interface ServiceStatus {
  key: string;
  label: string;
  group: "core" | "payments" | "shipping" | "messaging" | "storage";
  state: ServiceState;
  /** Whether this environment holds credentials for it. */
  configured: boolean;
  /** Null when no live check ran — not the same as a failed one. */
  reachable: boolean | null;
  detail: string;
  latency_ms: number | null;
  required: boolean;
}

export interface ServiceStatusReport {
  checked_at: string;
  services: ServiceStatus[];
}

export function useServiceStatus() {
  return useQuery({
    queryKey: ["developer", "service-status"],
    queryFn: () =>
      unwrap<ServiceStatusReport>(api.get("/developer/service-status")),
    // Every load makes real calls to third parties, so this is not
    // something to refetch on every window focus. The refresh button is
    // the deliberate way to ask again.
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });
}

/** The five states an engineer reads, with what each one means for the
 * shop rather than for the process. */
export const SERVICE_STATE_LABELS: Record<
  ServiceState,
  {
    label: string;
    tone: "success" | "warning" | "error" | "neutral" | "info";
    icon: ComponentType<SVGProps<SVGSVGElement>>;
  }
> = {
  ok: { label: "Opérationnel", tone: "success", icon: StatusOrderConfirmedIcon },
  degraded: { label: "Dégradé", tone: "warning", icon: StatusCarrierIssueIcon },
  down: { label: "Hors service", tone: "error", icon: StatusOrderCancelledIcon },
  unconfigured: { label: "Non configuré", tone: "warning", icon: StatusInfoIcon },
  disabled: { label: "Désactivé", tone: "neutral", icon: StatusPausedIcon },
};

export const SERVICE_GROUP_LABELS: Record<ServiceStatus["group"], string> = {
  core: "Infrastructure",
  payments: "Paiement",
  shipping: "Livraison",
  messaging: "Messagerie",
  storage: "Fichiers",
};
