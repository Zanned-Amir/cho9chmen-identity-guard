import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PasswordPolicy {
  min_length: number;
  require_uppercase: boolean;
  require_lowercase: boolean;
  require_numbers: boolean;
  require_special_chars: boolean;
}

const SPECIAL_CHARS_PATTERN = /[!@#$%^&*()_+\-=[\]{};:'"\\|,.<>/?]/;

interface Requirement {
  label: string;
  met: boolean;
}

/** Same rules IsPasswordPolicy/PasswordPolicyValidator check server-side —
 * see backend/src/common/decorator/password-policy.decorator.ts. Kept in
 * sync by construction, not by copying regexes by hand: both sides test
 * for "a character in [A-Z]", not some looser approximation. */
function buildRequirements(password: string, policy: PasswordPolicy): Requirement[] {
  const requirements: Requirement[] = [
    {
      label: `${policy.min_length} caractères minimum`,
      met: password.length >= policy.min_length,
    },
  ];

  if (policy.require_uppercase) {
    requirements.push({ label: "Une majuscule (A-Z)", met: /[A-Z]/.test(password) });
  }
  if (policy.require_lowercase) {
    requirements.push({ label: "Une minuscule (a-z)", met: /[a-z]/.test(password) });
  }
  if (policy.require_numbers) {
    requirements.push({ label: "Un chiffre (0-9)", met: /\d/.test(password) });
  }
  if (policy.require_special_chars) {
    requirements.push({
      label: "Un caractère spécial (!@#…)",
      met: SPECIAL_CHARS_PATTERN.test(password),
    });
  }

  return requirements;
}

interface PasswordRequirementsChecklistProps {
  password: string;
  policy: PasswordPolicy;
  className?: string;
}

/**
 * Live checklist under a password field — every rule the backend will
 * actually enforce, each with its own check/✕, updating on every
 * keystroke. Fed from StoreConfig's public password_policy rather than a
 * hardcoded guess, so it can never promise something the server then
 * rejects (or silently accept something the server doesn't).
 */
export function PasswordRequirementsChecklist({
  password,
  policy,
  className,
}: PasswordRequirementsChecklistProps) {
  const requirements = buildRequirements(password, policy);

  return (
    <ul className={cn("flex flex-col gap-1", className)}>
      {requirements.map((req) => (
        <li
          key={req.label}
          className={cn(
            "flex items-center gap-1.5 text-caption",
            req.met ? "text-success" : "text-error",
          )}
        >
          {req.met ? (
            <Check className="size-3.5 shrink-0" />
          ) : (
            <X className="size-3.5 shrink-0" />
          )}
          {req.label}
        </li>
      ))}
    </ul>
  );
}
