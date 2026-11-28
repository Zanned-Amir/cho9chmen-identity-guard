// components/ui/sonner.tsx
// Global toast styling — matches Figma "Feedback/Alert" (node 2446:2956):
// tinted pill per tone, 20px status icon, message, trailing "×". Configured
// once here via sonner's `classNames`/`icons` props so every existing
// `toast.success("...")` / `toast.error("...")` call site across the app
// picks up the new look with no changes at the call site.
import { useLocation } from "react-router";
import { Toaster as Sonner } from "sonner";
import { CheckCircle2, AlertTriangle, XCircle, Info } from "lucide-react";

export function Toaster() {
  // One Toaster for both apps (mounted once in providers.tsx), but they
  // don't want the same timing or placement:
  //
  // - A storefront toast is a short confirmation ("Ajouté au panier") the
  //   shopper already expects, so it clears fast rather than sitting over
  //   the page. The backoffice keeps 4s: its toasts carry the reason a
  //   save failed, which an admin has to actually read.
  // - The storefront header is sticky and 82px tall (plus its 56px nav
  //   row), so the default 24px offset dropped every toast right on top
  //   of it. Clearing the header is what this larger offset buys.
  const isBackoffice = useLocation().pathname.startsWith("/backoffice");

  return (
    <Sonner
      position="top-right"
      duration={isBackoffice ? 4000 : 2000}
      gap={14}
      offset={isBackoffice ? 24 : 96}
      visibleToasts={4}
      closeButton
      icons={{
        info: <Info className="size-5 text-info" />,
        success: <CheckCircle2 className="size-5 text-success" />,
        warning: <AlertTriangle className="size-5 text-warning" />,
        error: <XCircle className="size-5 text-error" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex items-center gap-3 w-[360px] max-w-full rounded-[10px] px-3.5 py-3 bg-navy-50",
          icon: "!m-0 shrink-0",
          content: "flex-1 min-w-0",
          title: "text-body-sm text-foreground",
          description: "text-caption text-foreground-muted",
          closeButton:
            "!static !left-auto !right-auto !top-auto !translate-x-0 !translate-y-0 !m-0 !size-5 shrink-0 !border-none !bg-transparent text-foreground-muted hover:text-foreground",
          success: "!bg-green-50",
          error: "!bg-red-50",
          warning: "!bg-amber-50",
          info: "!bg-navy-50",
        },
      }}
    />
  );
}
