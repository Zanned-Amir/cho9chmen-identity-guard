import { LandingContent } from "@/features/landing/components/LandingContent";
import { buildMeta } from "@/lib/seo";

export function meta() {
  return buildMeta({
    title: "Cho9chmen Identity Guard",
    description:
      "Cho9chmen bloque la saisie de vos mots de passe, codes et cartes sur les fausses pages de connexion, et vous explique pourquoi en darija, en français ou en anglais.",
    path: "/",
  });
}

export default function LandingPage() {
  return <LandingContent />;
}
