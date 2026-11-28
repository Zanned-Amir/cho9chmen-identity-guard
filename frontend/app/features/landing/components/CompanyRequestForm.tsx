import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";
import { z } from "zod";
import { Button, Input, Textarea } from "@/components/ui";
import { FormField } from "@/features/backoffice/components/FormField";
import { useSendCompanyRequest } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";
import { LandingHeader } from "./LandingHeader";

const DOMAIN = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/;

const schema = z.object({
  company_name: z.string().trim().min(2, "Nom de l'entreprise requis").max(100),
  contact_name: z.string().trim().min(2, "Votre nom est requis").max(120),
  contact_email: z.email("Adresse e-mail invalide"),
  contact_phone: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[+0-9 ().-]{6,30}$/.test(v), "Numéro invalide"),
  employees: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 1), "Nombre invalide"),
  login_domain: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => v === "" || DOMAIN.test(v), "Un domaine, ex. mail.entreprise.tn"),
  message: z.string().trim().max(1000),
  website: z.string(),
});
type Values = z.infer<typeof schema>;

const EMPTY: Values = {
  company_name: "",
  contact_name: "",
  contact_email: "",
  contact_phone: "",
  employees: "",
  login_domain: "",
  message: "",
  website: "",
};

/** "Cho9chmen pour notre entreprise": our team creates the company console from this request. */
export function CompanyRequestForm() {
  const send = useSendCompanyRequest();
  // Pre-filled when coming from the console ("Demander une nouvelle entreprise").
  const [params] = useSearchParams();
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { ...EMPTY, contact_email: params.get("email") ?? "", contact_name: params.get("name") ?? "" },
  });

  const onSubmit = async (values: Values) => {
    try {
      await send.mutateAsync({
        company_name: values.company_name,
        contact_name: values.contact_name,
        contact_email: values.contact_email,
        ...(values.contact_phone ? { contact_phone: values.contact_phone } : {}),
        ...(values.employees ? { employees: Number(values.employees) } : {}),
        ...(values.login_domain ? { login_domain: values.login_domain } : {}),
        ...(values.message ? { message: values.message } : {}),
        ...(values.website ? { website: values.website } : {}),
      });
      setSent(true);
    } catch (error) {
      toastApiError(error, "Impossible d'envoyer la demande. Réessayez dans un instant.");
    }
  };

  return (
    <div className="h-screen overflow-y-auto overflow-x-clip bg-background">
      <LandingHeader />
      <main className="mx-auto grid max-w-[1100px] gap-10 px-6 py-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-20">
        <section>
          <span className="text-overline text-accent-text">POUR LES ENTREPRISES</span>
          <h1 className="mt-3 text-h3 text-primary lg:text-h2">Demander un compte entreprise</h1>
          <p className="mt-4 text-body-lg text-foreground-secondary">
            Laissez-nous vos coordonnées : notre équipe crée la console de votre entreprise et vous envoie un lien pour
            choisir votre mot de passe.
          </p>
          <ul className="mt-8 flex flex-col gap-4 text-body text-foreground">
            <li>1. Vous envoyez la demande (2 minutes).</li>
            <li>2. Nous vérifions et créons votre console.</li>
            <li>3. Vous recevez un e-mail pour vous connecter, puis vous inscrivez vos postes.</li>
          </ul>
          <p className="mt-8 text-body-sm text-foreground-secondary">
            Déjà un compte ?{" "}
            <Link to="/org/auth/login" className="text-accent-text underline-offset-4 hover:underline">
              Se connecter à la console
            </Link>
          </p>
        </section>

        <section className="rounded-3xl border border-border-subtle bg-white p-6 shadow-[0_20px_50px_rgba(13,40,83,0.08)] lg:p-8">
          {sent ? (
            <div className="flex flex-col items-start gap-4 py-8">
              <CheckCircle2 className="size-10 text-success" aria-hidden />
              <h2 className="text-h4 text-foreground">Demande envoyée</h2>
              <p className="text-body text-foreground-secondary">
                Merci ! Notre équipe vous recontacte par e-mail dès que la console de votre entreprise est prête.
              </p>
              <Link to="/" className="text-label text-accent-text underline-offset-4 hover:underline">
                Retour à l'accueil
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-navy-50">
                  <Building2 className="size-5 text-primary" aria-hidden />
                </span>
                <h2 className="text-h4 text-foreground">Votre entreprise</h2>
              </div>
              <FormField label="Nom de l'entreprise" required error={errors.company_name?.message}>
                <Input {...register("company_name")} autoComplete="organization" />
              </FormField>
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label="Votre nom" required error={errors.contact_name?.message}>
                  <Input {...register("contact_name")} autoComplete="name" />
                </FormField>
                <FormField label="E-mail professionnel" required error={errors.contact_email?.message}>
                  <Input type="email" {...register("contact_email")} autoComplete="email" />
                </FormField>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label="Téléphone" error={errors.contact_phone?.message}>
                  <Input type="tel" {...register("contact_phone")} autoComplete="tel" />
                </FormField>
                <FormField label="Nombre d'employés" error={errors.employees?.message}>
                  <Input inputMode="numeric" {...register("employees")} />
                </FormField>
              </div>
              <FormField
                label="Page de connexion à protéger"
                helperText="Votre webmail, VPN ou ERP, ex. mail.entreprise.tn"
                error={errors.login_domain?.message}
              >
                <Input {...register("login_domain")} placeholder="mail.entreprise.tn" autoCapitalize="none" />
              </FormField>
              <FormField label="Message" error={errors.message?.message}>
                <Textarea rows={4} {...register("message")} />
              </FormField>
              {/* Honeypot: hidden from people, filled only by bots. */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="absolute -left-[9999px] h-0 w-0 opacity-0"
                {...register("website")}
              />
              <Button type="submit" disabled={isSubmitting} className="w-full sm:w-fit">
                Envoyer la demande
              </Button>
              <p className="text-caption text-foreground-muted">
                Ces informations servent uniquement à créer votre compte et à vous recontacter.
              </p>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
