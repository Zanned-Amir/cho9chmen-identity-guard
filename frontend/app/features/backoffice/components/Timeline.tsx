import { useState } from "react";
import { Toggle } from "@/components/ui";
import { cn } from "@/lib/utils";

type TimelineStatus =
  "received" | "confirmed" | "shipped" | "delivered" | "cancelled";

const statusColors: Record<TimelineStatus, string> = {
  received: "bg-primary",
  confirmed: "bg-green-500",
  shipped: "bg-amber-500",
  delivered: "bg-foreground-muted",
  cancelled: "bg-error",
};

interface TimelineEvent {
  id: string;
  status: TimelineStatus;
  label: string;
  date: string;
  // Who performed the action ("Système" for automated/webhook-triggered
  // entries) — only order history events carry this today (LiveViewPage's
  // mock data and order-return events don't), so it's optional and the
  // "Mode détaillé" toggle only appears when at least one event has it.
  actorLabel?: string;
  // Extra "Label : valeur" lines from the event's metadata, shown only in
  // verbose mode — e.g. cancellation reason, tracking number, amount.
  details?: string[];
}

interface TimelineProps {
  events: TimelineEvent[];
}

export function Timeline({ events }: TimelineProps) {
  const [verbose, setVerbose] = useState(false);
  const hasAuditData = events.some((event) => event.actorLabel || event.details?.length);

  return (
    <div className="flex flex-col">
      {hasAuditData && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <span className="text-body-sm text-foreground-secondary">
            Mode détaillé, voir le responsable et le détail de chaque action
          </span>
          <Toggle pressed={verbose} onPressedChange={setVerbose} />
        </div>
      )}

      {events.map((event, i) => {
        const isLast = i === events.length - 1;

        return (
          <div key={event.id} className="flex gap-4">
            {/* Dot + line */}
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  "h-3.5 w-3.5 shrink-0 rounded-full",
                  statusColors[event.status],
                )}
              />
              {!isLast && <div className="w-0.5 flex-1 bg-border" />}
            </div>

            {/* Content */}
            <div className={cn("pb-5", isLast && "pb-0")}>
              <p className="text-body font-medium text-foreground">
                {event.label}
              </p>
              <p className="text-caption text-foreground-muted">{event.date}</p>

              {verbose && (event.actorLabel || event.details?.length) ? (
                <div className="mt-2 flex flex-col gap-1 rounded-lg bg-background-subtle p-3">
                  {event.actorLabel && (
                    <p className="text-caption text-foreground-secondary">
                      Responsable : <span className="font-medium text-foreground">{event.actorLabel}</span>
                    </p>
                  )}
                  {event.details?.map((detail) => (
                    <p key={detail} className="text-caption text-foreground-secondary">
                      {detail}
                    </p>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
