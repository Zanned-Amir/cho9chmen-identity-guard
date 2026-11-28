import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { useNavigate } from "react-router";
import { cn } from "@/lib/utils";
import { Avatar, Divider } from "@/components/ui";

// --- MenuItem ---

const menuItemVariants = cva(
  "flex w-full items-center px-4 py-3 text-sm font-medium cursor-pointer transition-colors",
  {
    variants: {
      tone: {
        default: "text-primary hover:bg-background-subtle",
        danger: "text-error hover:bg-error/5",
      },
    },
    defaultVariants: {
      tone: "default",
    },
  },
);

export interface MenuItemProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof menuItemVariants> {}

export function MenuItem({ className, tone, ...props }: MenuItemProps) {
  return (
    <button
      type="button"
      className={cn(menuItemVariants({ tone }), className)}
      {...props}
    />
  );
}

// --- ProfileMenuHeader ---

interface ProfileMenuHeaderProps {
  name: string;
  email: string;
  avatarSrc?: string;
}

function ProfileMenuHeader({ name, email, avatarSrc }: ProfileMenuHeaderProps) {
  return (
    <div className="flex items-center gap-3 px-3.5 py-3.5">
      <Avatar src={avatarSrc} name={name} size="md" />
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold text-primary">{name}</span>
        <span className="text-xs text-foreground-muted">{email}</span>
      </div>
    </div>
  );
}

// --- ProfileMenu ---

export interface ProfileMenuItem {
  label: string;
  to?: string;
  onClick?: () => void;
  tone?: "default" | "danger";
  icon?: React.ReactNode;
}

export interface ProfileMenuProps {
  name: string;
  email: string;
  avatarSrc?: string;
  items: ProfileMenuItem[];
  dangerItems?: ProfileMenuItem[];
  className?: string;
}

export function ProfileMenu({
  name,
  email,
  avatarSrc,
  items,
  dangerItems,
  className,
}: ProfileMenuProps) {
  const navigate = useNavigate();

  const handleItemClick = (item: ProfileMenuItem) => {
    item.onClick?.();

    if (item.to) {
      navigate(item.to);
    }
  };

  return (
    <div
      className={cn(
        "w-56 overflow-hidden rounded-xl border border-border bg-background shadow-lg",
        className,
      )}
    >
      <ProfileMenuHeader name={name} email={email} avatarSrc={avatarSrc} />

      <Divider />

      <div className="py-1.5">
        {items.map((item) => (
          <MenuItem
            key={item.label}
            tone={item.tone ?? "default"}
            onClick={() => handleItemClick(item)}
          >
            {item.icon && <span className="mr-2 inline-flex size-4">{item.icon}</span>}
            {item.label}
          </MenuItem>
        ))}

        {dangerItems && dangerItems.length > 0 && (
          <>
            <Divider />
            {dangerItems.map((item) => (
              <MenuItem
                key={item.label}
                tone={item.tone ?? "danger"}
                onClick={() => handleItemClick(item)}
              >
                {item.icon && <span className="mr-2 inline-flex size-4">{item.icon}</span>}
                {item.label}
              </MenuItem>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
