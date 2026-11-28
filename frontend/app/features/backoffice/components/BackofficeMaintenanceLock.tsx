import { LockKeyhole, LogOut, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button, Logo } from "@/components/ui";
import { useLogout } from "@/features/auth/hooks";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { useUpdateMaintenanceConfig } from "@/features/config/hooks";

export interface BackofficeMaintenanceLockProps {
  message?: string | null;
}

/** Full-page takeover shown in place of the entire backoffice while both
 * `is_under_maintenance` and `maintenance_blocks_backoffice` are on —
 * mirrors the storefront's own MaintenancePage, for the same "there is
 * nothing behind this to use right now" reason.
 *
 * Unlike the storefront's version this needs its own way back: the toggle
 * that put the backoffice in this state lives on a settings page nobody
 * here can reach anymore. Whoever holds maintenance_config:manage gets a
 * button right on this screen instead — the PATCH itself is already
 * @BypassMaintenance() server-side (see store-config.controller.ts), this
 * is just giving that permission a door on a screen with no navigation. */
export function BackofficeMaintenanceLock({ message }: BackofficeMaintenanceLockProps) {
  const ability = useAppAbility();
  const canUnlock = ability.can("update", "maintenance_config");
  const updateConfig = useUpdateMaintenanceConfig();
  const logout = useLogout();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center gap-6 bg-background-cream px-4 py-16 text-center">
      <Logo />

      <span className="flex size-16 items-center justify-center rounded-full bg-navy-50 text-primary">
        <LockKeyhole className="size-7" />
      </span>

      <div className="flex max-w-120 flex-col gap-2">
        <h1 className="text-h3 text-foreground">Back-office temporairement bloqué</h1>
        <p className="text-body text-foreground-secondary">
          {message ||
            "L'équipe technique a restreint l'accès au back-office pendant cette maintenance."}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {canUnlock && (
          <Button
            onClick={() => {
              updateConfig.mutate(
                { maintenance_blocks_backoffice: false },
                {
                  onSuccess: () => toast.success("Accès au back-office rétabli"),
                  onError: () => toast.error("Impossible de rétablir l'accès."),
                },
              );
            }}
            disabled={updateConfig.isPending}
          >
            <RefreshCw className="size-4" />
            {updateConfig.isPending ? "Rétablissement..." : "Rétablir l'accès au back-office"}
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            logout.mutate(undefined, {
              onSettled: () => navigate("/backoffice/auth/login"),
            });
          }}
        >
          <LogOut className="size-4" />
          Se déconnecter
        </Button>
      </div>
    </div>
  );
}
