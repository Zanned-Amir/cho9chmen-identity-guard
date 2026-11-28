import { CompanyRequestForm } from "@/features/landing/components/CompanyRequestForm";
import { buildMeta } from "@/lib/seo";

export function meta() {
  return buildMeta({
    title: "Demander un compte entreprise · Cho9chmen",
    description: "Protégez les pages de connexion de votre entreprise : notre équipe crée votre console Cho9chmen.",
    path: "/entreprises/demande",
  });
}

export default function CompanyRequestPage() {
  return <CompanyRequestForm />;
}
