import { KeyRound, Laptop, Minus, Plus, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import type { MemberCode } from "@/features/shield/api";
import { useMemberCodeActions } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";
import { useModal } from "@/lib/context/ModalContext";

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";

/** Personal code, device limit and connected browsers for one member. Shows device status only, never browsing. */
export function MemberCodePanel({ orgId, entry }: { orgId: number | null; entry: MemberCode }) {
  const { updateMax, rotate, revoke } = useMemberCodeActions(orgId);
  const { openConfirmModal } = useModal();
  const used = entry.devices.length;

  const changeMax = async (next: number) => {
    if (next < 1 || next > 20) return;
    try {
      await updateMax.mutateAsync({ userId: entry.user_id, max: next });
    } catch (error) {
      toastApiError(error, "Impossible de modifier la limite d'appareils.");
    }
  };

  const confirmRotate = () =>
    openConfirmModal({
      icon: <RefreshCw className="size-5" />,
      iconVariant: "warning",
      title: "Générer un nouveau code ?",
      description:
        "L'ancien code ne permettra plus de connecter un navigateur. Les navigateurs déjà connectés restent protégés. Le nouveau code est envoyé par e-mail au membre.",
      confirmLabel: "Générer",
      onConfirm: async () => {
        try {
          await rotate.mutateAsync(entry.user_id);
          toast.success("Nouveau code envoyé");
        } catch (error) {
          toastApiError(error, "Impossible de générer un nouveau code.");
        }
      },
    });

  const confirmRevoke = (deviceId: number, label: string | null) =>
    openConfirmModal({
      icon: <X className="size-5" />,
      iconVariant: "danger",
      title: `Déconnecter « ${label ?? "ce navigateur"} » ?`,
      description: "Ce navigateur ne sera plus relié à l'entreprise. Le membre pourra le reconnecter avec son code.",
      confirmLabel: "Déconnecter",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await revoke.mutateAsync(deviceId);
          toast.success("Navigateur déconnecté");
        } catch (error) {
          toastApiError(error, "Impossible de déconnecter ce navigateur.");
        }
      },
    });

  return (
    <div className="mt-3 rounded-xl border border-border-subtle bg-background-subtle p-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="size-4 text-primary" />
          <span className="font-mono text-body font-semibold tracking-widest text-primary">{entry.code}</span>
          <button
            type="button"
            onClick={confirmRotate}
            disabled={rotate.isPending}
            className="rounded-md p-1 text-foreground-secondary hover:bg-background hover:text-primary"
            aria-label="Générer un nouveau code"
            title="Générer un nouveau code"
          >
            <RefreshCw className="size-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-body-sm text-foreground-secondary">Appareils</span>
          <button
            type="button"
            aria-label="Diminuer la limite"
            disabled={updateMax.isPending || entry.max_devices <= Math.max(1, used)}
            onClick={() => changeMax(entry.max_devices - 1)}
            className="flex size-7 items-center justify-center rounded-md border border-border bg-background text-primary disabled:text-foreground-muted"
          >
            <Minus className="size-3.5" />
          </button>
          <span className="min-w-12 text-center text-body-sm font-semibold text-foreground">
            {used} / {entry.max_devices}
          </span>
          <button
            type="button"
            aria-label="Augmenter la limite"
            disabled={updateMax.isPending || entry.max_devices >= 20}
            onClick={() => changeMax(entry.max_devices + 1)}
            className="flex size-7 items-center justify-center rounded-md border border-border bg-background text-primary disabled:text-foreground-muted"
          >
            <Plus className="size-3.5" />
          </button>
        </div>

        <span className="text-caption text-foreground-muted">
          Nouveau code automatique le {new Date(entry.next_rotation_at).toLocaleDateString("fr-FR")}
        </span>
      </div>

      {entry.devices.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-1.5">
          {entry.devices.map((device) => (
            <li key={device.id} className="flex items-center justify-between gap-3 rounded-lg bg-background px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <Laptop className="size-4 shrink-0 text-foreground-secondary" />
                <span className="truncate text-body-sm text-foreground">{device.label ?? "Navigateur"}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="hidden text-caption text-foreground-muted sm:inline">
                  Connecté le {formatDate(device.connected_at)} · actif {formatDate(device.last_seen_at)}
                </span>
                <button
                  type="button"
                  onClick={() => confirmRevoke(device.id, device.label)}
                  className="rounded-md p-1 text-foreground-secondary hover:bg-red-50 hover:text-error"
                  aria-label="Déconnecter ce navigateur"
                >
                  <X className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-caption text-foreground-muted">Aucun navigateur connecté avec ce code.</p>
      )}
    </div>
  );
}
