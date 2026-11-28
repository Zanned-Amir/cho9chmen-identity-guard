import { InstallGuide } from "@/features/landing/components/InstallGuide";
import { buildMeta } from "@/lib/seo";

export function meta() {
  return buildMeta({
    title: "Installer Cho9chmen",
    description: "Téléchargez l'extension Chrome Cho9chmen et installez-la en une minute.",
    path: "/install",
  });
}

export default function InstallPage() {
  return <InstallGuide />;
}
