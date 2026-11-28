import { zodResolver } from "@hookform/resolvers/zod";
import { Building2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, Input } from "@/components/ui";
import { FormField } from "@/features/backoffice/components/FormField";
import { toastApiError } from "@/lib/api-error";
import { useCreateCompanyFromBackoffice } from "../hooks";

const DOMAIN = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/;

const schema = z.object({
  company_name: z.string().trim().min(2, "Nom de l'entreprise requis").max(100),
  contact_name: z.string().trim().min(2, "Nom du contact requis").max(120),
  contact_email: z.email("Adresse e-mail invalide"),
  contact_phone: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[+0-9 ().-]{6,30}$/.test(v), "Numéro invalide"),
  login_domain: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => v === "" || DOMAIN.test(v), "Un domaine, ex. mail.entreprise.tn"),
});
type Values = z.infer<typeof schema>;

const EMPTY: Values = { company_name: "", contact_name: "", contact_email: "", contact_phone: "", login_domain: "" };

/** Companies are created only by our team, here. The contact becomes owner and gets a set-password email. */
export function CreateCompanyCard({ onDone }: { onDone: () => void }) {
  const create = useCreateCompanyFromBackoffice();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: EMPTY });

  const onSubmit = async (values: Values) => {
    try {
      const result = await create.mutateAsync({
        company_name: values.company_name,
        contact_name: values.contact_name,
        contact_email: values.contact_email,
        ...(values.contact_phone ? { contact_phone: values.contact_phone } : {}),
        ...(values.login_domain ? { login_domain: values.login_domain } : {}),
      });
      toast.success(
        result.new_account
          ? `${values.company_name} créée. ${values.contact_email} a reçu le lien pour choisir son mot de passe.`
          : `${values.company_name} créée et rattachée au compte existant de ${values.contact_email}.`,
      );
      reset(EMPTY);
      onDone();
    } catch (error) {
      toastApiError(error, "Impossible de créer cette entreprise.");
    }
  };

  return (
    <SectionCard
      icon={Building2}
      title="Créer une entreprise"
      description="Le contact devient propriétaire de la console. S'il n'a pas de compte, il reçoit un e-mail pour choisir son mot de passe."
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
        <FormField label="Nom de l'entreprise" required error={errors.company_name?.message}>
          <Input {...register("company_name")} />
        </FormField>
        <div className="grid gap-5 md:grid-cols-2">
          <FormField label="Nom du contact" required error={errors.contact_name?.message}>
            <Input {...register("contact_name")} />
          </FormField>
          <FormField label="E-mail du contact" required error={errors.contact_email?.message}>
            <Input type="email" {...register("contact_email")} />
          </FormField>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <FormField label="Téléphone" error={errors.contact_phone?.message}>
            <Input type="tel" {...register("contact_phone")} />
          </FormField>
          <FormField
            label="Page de connexion à protéger"
            helperText="Ajoutée à ses pages de connexion, à vérifier dans Entreprises"
            error={errors.login_domain?.message}
          >
            <Input {...register("login_domain")} placeholder="mail.entreprise.tn" autoCapitalize="none" />
          </FormField>
        </div>
        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onDone}>
            Annuler
          </Button>
          <Button type="submit" disabled={!isDirty || isSubmitting}>
            Créer l'entreprise
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}
