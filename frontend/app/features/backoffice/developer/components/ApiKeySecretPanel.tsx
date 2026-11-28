import { Copy, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui";

interface ApiKeySecretPanelProps {
  apiKey: string;
  /** Where to go once the admin confirms they've copied it. */
  onDone: () => void;
  doneLabel?: string;
}

/**
 * The one and only time the secret is visible.
 *
 * Only a hash is stored, so this cannot be shown again — which is exactly
 * the property that makes a leaked key a bounded problem rather than an
 * open-ended one. Rendered inline on the page rather than in a dialog: a
 * modal invites dismissal with a stray click or an Escape, and this is
 * the one screen where losing the content costs a rotation and a
 * conversation with whoever consumes the key.
 */
export function ApiKeySecretPanel({
  apiKey,
  onDone,
  doneLabel = "J'ai copié la clé",
}: ApiKeySecretPanelProps) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(apiKey);
      toast.success("Clé copiée");
    } catch {
      toast.error("Impossible de copier. Sélectionnez la clé à la main.");
    }
  };

  return (
    <div className="flex max-w-3xl flex-col gap-4 rounded-2xl border border-border bg-white p-6">
      <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-700" />
        <p className="text-body-sm text-amber-700">
          Copiez cette clé maintenant : elle ne sera plus jamais affichée. Seule
          une empreinte est conservée. En cas de perte, il faudra la renouveler.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background-subtle p-3">
        <code className="min-w-0 flex-1 break-all font-mono text-body-sm text-foreground">
          {apiKey}
        </code>
        <Button type="button" variant="secondary" size="sm" onClick={copy}>
          <Copy className="size-4" />
          Copier
        </Button>
      </div>

      <p className="text-caption text-foreground-muted">
        Transmettez-la par un canal sûr. Elle s'envoie dans l'en-tête
        <code className="mx-1 font-mono">Authorization: Bearer …</code>
        (ou <code className="mx-1 font-mono">X-API-Key</code>), jamais dans
        l'URL.
      </p>

      <div>
        <Button type="button" onClick={onDone}>
          {doneLabel}
        </Button>
      </div>
    </div>
  );
}
