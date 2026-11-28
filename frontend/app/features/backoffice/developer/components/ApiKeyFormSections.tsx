import { Input, Select } from "@/components/ui";
import { ChipInput } from "@/features/backoffice/components/ChipInput";
import { validateIpAddress } from "@/features/backoffice/api-keys/validation";
import { FormField } from "@/features/backoffice/components/FormField";
import { FormSection } from "@/features/backoffice/components/Formsection";
import { LIFETIME_OPTIONS } from "@/features/backoffice/api-keys/constants";

interface ApiKeyIdentitySectionProps {
  label: string;
  onLabelChange: (value: string) => void;
  lifetimeDays: string;
  onLifetimeChange: (value: string) => void;
  allowedIps: string[];
  onAllowedIpsChange: (value: string[]) => void;
  /** Editing an existing key: its lifetime only moves if deliberately
   * changed, so the control explains that it re-dates from today. */
  isEditing?: boolean;
  labelError?: string;
}

/** Shared by the create and edit pages so the two cannot drift — the same
 * reasoning that put the roles form fields in one place. */
export function ApiKeyIdentitySection({
  label,
  onLabelChange,
  lifetimeDays,
  onLifetimeChange,
  allowedIps,
  onAllowedIpsChange,
  isEditing = false,
  labelError,
}: ApiKeyIdentitySectionProps) {
  return (
    <FormSection
      title="Identité & validité"
      description="À qui la clé est destinée, combien de temps elle vit, et d'où elle peut être utilisée."
      spacing="compact"
      className="max-w-2xl"
    >
      <FormField
        label="Nom"
        required
        error={labelError}
        helperText="Affiché dans la liste des clés"
      >
        <Input
          value={label}
          onChange={(event) => onLabelChange(event.target.value)}
          placeholder="ex : Plateforme marketing"
        />
      </FormField>

      <FormField
        label="Durée de validité"
        helperText={
          isEditing
            ? "Changer cette valeur repousse l'échéance à compter d'aujourd'hui. Un an au maximum."
            : "La clé cesse de fonctionner à l'échéance. Un an au maximum : une clé sans fin de validité est celle que personne ne revoit jamais."
        }
      >
        <Select value={lifetimeDays} onChange={onLifetimeChange}>
          {LIFETIME_OPTIONS.map((option) => (
            <option key={option.value} value={String(option.value)}>
              {option.label}
            </option>
          ))}
        </Select>
      </FormField>

      <FormField
        label="Adresses IP autorisées"
        helperText="Entrée pour ajouter une adresse. Vide = aucune restriction. Une clé volée devient inutilisable ailleurs."
      >
        <ChipInput
          value={allowedIps}
          onChange={onAllowedIpsChange}
          placeholder="41.226.0.1"
          validate={validateIpAddress}
          duplicateMessage="Cette adresse est déjà autorisée."
        />
      </FormField>
    </FormSection>
  );
}
