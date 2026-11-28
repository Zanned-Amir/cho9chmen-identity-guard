import { cva,  } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Eye, Pencil, Printer, XCircle } from "lucide-react";

// --- CVA Variants ---

const menuItemVariants = cva(
  "flex items-center gap-2.5 px-3 py-2 rounded-lg w-full text-left text-body-sm font-heading font-medium cursor-pointer transition-colors border-none bg-transparent",
  {
    variants: {
      variant: {
        default: "text-foreground hover:bg-background-subtle",
        danger: "text-error hover:bg-red-50",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

// --- Types ---

interface MenuAction {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  variant?: "default" | "danger";
}

interface RowActionsMenuProps {
  actions?: MenuAction[];
  className?: string;
}

// --- Default actions ---

const defaultActions: MenuAction[] = [
  { icon: <Eye className="size-4" />, label: "Voir la commande" },
  { icon: <Pencil className="size-4" />, label: "Modifier la commande" },
  {
    icon: <Printer className="size-4" />,
    label: "Imprimer le bon de livraison",
  },
  {
    icon: <XCircle className="size-4" />,
    label: "Annuler la commande",
    variant: "danger",
  },
];

// --- Component ---

export function RowActionsMenu({
  actions = defaultActions,
  className,
}: RowActionsMenuProps) {
  const dangerIndex = actions.findIndex((a) => a.variant === "danger");

  return (
    <div
      className={cn(
        "flex flex-col gap-0.5 p-1.5 bg-background border border-border rounded-xl w-[236px]",
        "shadow-[0_2px_6px_-1px_rgba(13,40,83,0.06),0_10px_24px_-6px_rgba(13,40,83,0.12)]",
        className,
      )}
    >
      {actions.map((action, index) => (
        <div key={index}>
          {index === dangerIndex && dangerIndex > 0 && (
            <div className="h-px bg-border my-0.5" />
          )}
          <button
            className={cn(
              menuItemVariants({ variant: action.variant ?? "default" }),
            )}
            onClick={action.onClick}
          >
            {action.icon}
            <span>{action.label}</span>
          </button>
        </div>
      ))}
    </div>
  );
}
