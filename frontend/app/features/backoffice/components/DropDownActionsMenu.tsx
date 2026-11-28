import * as React from "react";
import { cva } from "class-variance-authority";
import { MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { useModal } from "@/lib/context/ModalContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type ConfirmConfig = {
  icon: React.ReactNode;
  iconVariant?: "warning" | "danger";
  title: string;
  description: string;
  cancelLabel?: string;
  confirmLabel: string;
  confirmVariant?: "primary" | "danger";
};

export type ActionItem =
  | {
      type?: never;
      label: string;
      icon: React.ReactNode;
      destructive?: boolean;
      onClick?: () => void | Promise<void>;
      confirm?: ConfirmConfig;
    }
  | { type: "divider" };

interface DropdownActionMenuProps {
  actions: ActionItem[];
  triggerClassName?: string;
  contentClassName?: string;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
}

const menuItemVariants = cva(
  [
    "flex items-center gap-2.5 px-3 py-2 rounded-lg",
    "text-body-sm font-heading font-medium",
    "cursor-pointer transition-colors",
  ],
  {
    variants: {
      variant: {
        default:
          "text-foreground focus:bg-background-subtle focus:text-foreground",
        destructive: "text-error focus:bg-red-50 focus:text-error",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export function DropdownActionMenu({
  actions,
  triggerClassName,
  contentClassName,
  align = "end",
  side = "bottom",
}: DropdownActionMenuProps) {
  const { openConfirmModal } = useModal();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center justify-center size-8 rounded-lg",
            "text-foreground-muted hover:text-foreground hover:bg-background-subtle",
            "transition-colors border-none bg-transparent cursor-pointer",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20",
            triggerClassName,
          )}
        >
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align={align}
        side={side}
        sideOffset={4}
        className={cn(
          "flex flex-col gap-0.5 p-1.5 min-w-[236px]",
          "bg-background border border-border rounded-xl",
          "shadow-[0_2px_6px_-1px_rgba(13,40,83,0.06),0_10px_24px_-6px_rgba(13,40,83,0.12)]",
          contentClassName,
        )}
      >
        {actions.map((item, index) =>
          item.type === "divider" ? (
            <DropdownMenuSeparator
              key={index}
              className="h-px bg-border mx-0 my-0.5"
            />
          ) : (
            <DropdownMenuItem
              key={index}
              onClick={() => {
                if (item.confirm) {
                  openConfirmModal({
                    ...item.confirm,
                    size: "sm",
                    onConfirm: async () => {
                      await item.onClick?.();
                    },
                  });
                  return;
                }

                void item.onClick?.();
              }}
              className={cn(
                menuItemVariants({
                  variant: item.destructive ? "destructive" : "default",
                }),
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
