import { useEffect, useState } from "react";
import { KeyRound, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

import { Alert, Button, Input, Modal } from "@/components/ui";
import { FormField } from "@/features/backoffice/components/FormField";
import { api } from "@/lib/axios";

/**
 * Ctrl/Cmd + Shift + X.
 *
 * Picking this took two tries. Ctrl+Shift+K opens Firefox's Web Console
 * — the browser handles it before the page sees the event, so
 * preventDefault() is too late. Ctrl+Alt+anything is worse on Windows:
 * Ctrl+Alt IS AltGr, which an AZERTY keyboard uses constantly for @ # [ ]
 * { }, so the combination is both easy to trigger by accident and liable
 * to be eaten by the layout. Ctrl/Cmd+Shift+X is unclaimed in Chrome,
 * Firefox, Edge and Safari and involves no AltGr.
 *
 * The Alt+K form is still accepted so a muscle-memory press keeps
 * working, but it is not what the UI advertises.
 *
 * Deliberately undocumented in the UI: nothing on any page names this
 * combination, and the refusal message does not mention that a bypass
 * exists. An escape hatch that advertises itself is an invitation to
 * go looking for the code it opens.
 */

function matchesShortcut(event: KeyboardEvent): boolean {
  const withModifier = event.ctrlKey || event.metaKey;
  if (!withModifier) return false;

  // event.code, not event.key: `key` is the composed character, which
  // changes with the modifier and the layout, while `code` names the
  // physical key.
  if (event.shiftKey && event.code === "KeyX") return true;
  return event.altKey && event.code === "KeyK";
}

export interface BackofficeBypassPromptProps {
  /** Render it already open — the blocked screen does this, since there
   * the prompt is the whole point of the page. */
  defaultOpen?: boolean;
  /** Drive it from the parent instead. The login page does this so its
   * "Saisir le code d'accès" button can open the same dialog the
   * keyboard shortcut opens. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Shown so someone can read their address to whoever maintains the
   * allowlist, instead of hunting for it. */
  clientIp?: string | null;
  /** False when the server has no bypass code configured, in which case
   * the prompt says so rather than rejecting every attempt. */
  bypassAvailable?: boolean;
}

/**
 * Asks for the developer access code and, on success, reloads.
 *
 * The grant lands in an httpOnly cookie set by the server, so there is
 * nothing to hold in React state — a full reload is both the simplest way
 * to re-run every loader with the new cookie and an honest signal that
 * the whole session's access has changed.
 */
export function BackofficeBypassPrompt({
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  clientIp,
  bypassAvailable = true,
}: BackofficeBypassPromptProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);

  // Controlled when a parent passes `open`, self-managed otherwise, so
  // the same component serves the always-mounted shortcut listener and
  // the login page's explicit button.
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!matchesShortcut(event)) return;
      // The browser binds this combination in some builds; claim it.
      event.preventDefault();
      setOpen(true);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function submit() {
    const trimmed = code.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);
    try {
      await api.post("/backoffice-access/bypass", { code: trimmed });
      toast.success("Accès développeur activé");
      // Not navigate(): the loaders that refused this session already ran,
      // and only a fresh document request re-runs them with the cookie.
      window.location.reload();
    } catch {
      // One message whatever went wrong — a wrong code and a rate-limited
      // one should look identical from outside.
      setError("Code invalide. Vérifiez-le et réessayez.");
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title="Accès développeur"
      size="sm"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3 rounded-xl bg-background-subtle p-3.5">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" />
          <div className="flex flex-col gap-1">
            <p className="text-body-sm font-medium text-foreground">
              Ce réseau n'est pas autorisé pour le backoffice.
            </p>
            {clientIp && (
              <p className="text-caption text-foreground-secondary">
                Votre adresse : <span className="font-mono">{clientIp}</span>
              </p>
            )}
          </div>
        </div>

        {bypassAvailable ? (
          <>
            <FormField label="Code d'accès" error={error ?? undefined}>
              <Input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void submit();
                  }
                }}
                type="password"
                autoComplete="off"
                autoFocus
                placeholder="••••••••"
                error={Boolean(error)}
              />
            </FormField>

            <Button
              onClick={() => void submit()}
              disabled={isSubmitting || code.trim().length === 0}
              className="w-full"
            >
              <KeyRound className="size-4" />
              {isSubmitting ? "Vérification…" : "Débloquer l'accès"}
            </Button>
          </>
        ) : (
          <Alert tone="warning">
            Aucun code d'accès n'est configuré sur ce serveur. Contactez
            l'administrateur pour ajouter votre adresse à la liste autorisée.
          </Alert>
        )}
      </div>
    </Modal>
  );
}
