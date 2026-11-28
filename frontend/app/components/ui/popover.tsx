import { Popover as PopoverPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

function Popover({ ...props }: ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />;
}

function PopoverTrigger({
  ...props
}: ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

function PopoverContent({
  className,
  align = "end",
  sideOffset = 8,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        collisionPadding={16}
        className={cn(
          // Radix keeps the trigger-to-content anchoring correct on its
          // own, but never shrinks tall content to fit — a popover with
          // more rows than the viewport had room for (e.g. FilterPopover
          // with several searchable groups, opened low on a short screen)
          // just rendered past the bottom edge with nothing to scroll it
          // back into view. `--radix-popover-content-available-height` is
          // the actual space Radix already measured between the trigger
          // and the nearest viewport edge — capping height to it, with
          // its own scrollbar, is what makes every popover built on this
          // primitive fit on screen regardless of where its trigger sits.
          // `overflow-hidden`, not `-auto` — this only needs to stop
          // content from growing past the cap; which part actually
          // scrolls internally (all of it, or just a middle section
          // between a pinned header/footer) is each consumer's own call,
          // same as FilterPopover's scrollable group list below.
          "z-50 flex max-h-(--radix-popover-content-available-height) flex-col overflow-hidden rounded-xl border border-border bg-background text-popover-foreground shadow-[0_2px_6px_-1px_rgba(13,40,83,0.06),0_12px_28px_-6px_rgba(13,40,83,0.12)] outline-none",
          "origin-(--radix-popover-content-transform-origin) duration-100",
          "data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverTrigger, PopoverContent };
