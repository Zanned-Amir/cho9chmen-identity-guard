import { KeyRound } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, Input, Select } from "@/components/ui";
import { FormField } from "@/features/backoffice/components/FormField";
import { toastApiError } from "@/lib/api-error";
import type { GuardAiModel, OrganizationGuardSettings } from "../api";
import { useConnectOrganizationAiKey, useDisconnectOrganizationAiKey } from "../hooks";

const MODEL_LABELS: Record<GuardAiModel, string> = {
  "claude-haiku-5-5": "Claude Haiku 5.5 (recommandé : rapide, très économique)",
  "claude-opus-5-5": "Claude Opus 5.5 (plus précis, plus cher)",
};

/**
 * "Bring your own key": the company pastes its Anthropic key once; the API checks it,
 * stores it encrypted and only ever shows a hint. Its employees' page analyses then use it.
 */
export function OrgAiKeyCard({ organizationId, settings }: { organizationId: number; settings: OrganizationGuardSettings }) {
  const connect = useConnectOrganizationAiKey(organizationId);
  const disconnect = useDisconnectOrganizationAiKey(organizationId);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState<GuardAiModel>(settings.ai_model ?? "claude-haiku-5-5");

  const connected = settings.ai_key_status === "connected";
  const rejected = settings.ai_key_status === "rejected";

  const onConnect = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await connect.mutateAsync({ api_key: apiKey.trim(), ai_model: model });
      setApiKey("");
      toast.success("Clé connectée");
    } catch (error) {
      toastApiError(error, "Impossible de connecter la clé.");
    }
  };

  const onDisconnect = async () => {
    try {
      await disconnect.mutateAsync();
      toast.success("Clé déconnectée : Cho9chmen utilise de nouveau sa propre clé.");
    } catch (error) {
      toastApiError(error, "Impossible de déconnecter la clé.");
    }
  };

  return (
    <SectionCard
      icon={KeyRound}
      title="Votre propre clé IA (facultatif)"
      description="Branchez votre clé Anthropic : l'analyse des pages pour vos employés utilise votre crédit et votre modèle. Sans clé, Cho9chmen utilise la sienne."
    >
      {settings.ai_key_status && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border-subtle bg-background-subtle px-4 py-3">
          {connected ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-label text-green-700">
              <span className="size-2 rounded-full bg-success" /> Connectée
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-label text-red-700">
              <span className="size-2 rounded-full bg-error" /> Refusée par Anthropic
            </span>
          )}
          <span className="text-body-sm text-foreground" dir="ltr">
            {settings.ai_api_key_hint}
          </span>
          {settings.ai_model && (
            <span className="text-body-sm text-foreground-secondary">{MODEL_LABELS[settings.ai_model]}</span>
          )}
          <Button type="button" variant="secondary" size="sm" className="ms-auto" onClick={onDisconnect} disabled={disconnect.isPending}>
            Déconnecter
          </Button>
        </div>
      )}

      {rejected && (
        <p className="text-body-sm text-foreground">
          Anthropic refuse cette clé (révoquée ou sans crédit). En attendant, vos employés restent protégés avec la clé
          Cho9chmen. Collez une nouvelle clé ci-dessous.
        </p>
      )}

      {!connected && (
        <form onSubmit={onConnect} className="flex flex-col gap-4">
          <FormField
            label="Clé API Anthropic"
            helperText="Créez-la sur platform.claude.com → API keys. Les crédits API inclus dans les abonnements Max, Ultra et Team fonctionnent aussi."
          >
            <Input
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="sk-ant-…"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </FormField>
          <FormField label="Modèle">
            <Select value={model} onChange={(value) => setModel(value as GuardAiModel)}>
              {Object.entries(MODEL_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </FormField>
          <div className="flex items-center justify-between gap-4">
            <p className="text-caption text-foreground-secondary">
              La clé est vérifiée auprès d'Anthropic, chiffrée sur nos serveurs et n'est jamais réaffichée.
            </p>
            <Button type="submit" disabled={!apiKey.trim().startsWith("sk-ant-") || connect.isPending}>
              {connect.isPending ? "Vérification…" : "Connecter"}
            </Button>
          </div>
        </form>
      )}
    </SectionCard>
  );
}
