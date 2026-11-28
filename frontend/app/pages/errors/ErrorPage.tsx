// app/pages/errors/ErrorPage.tsx
import { privateMeta } from "@/lib/seo";
import { useNavigate, useSearchParams } from "react-router";
import { WifiOff, ServerCrash } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ErrorPage } from "~/components/common/ErrorPage";

const errorIcons = {
  network: WifiOff,
  default: ServerCrash,
} as const;

/** Private or transactional: kept out of search results, with no
 * canonical. */
export function meta() {
  return privateMeta();
}

export async function loader() {
  return null;
}

export default function AppErrorPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();

  const type = (searchParams.get("type") ??
    "default") as keyof typeof errorIcons;
  const Icon = errorIcons[type] ?? errorIcons.default;
  const ns = errorIcons[type] ? type : "default";

  return (
    <ErrorPage
      variant="500"
      icon={Icon}
      title={t(`error.${ns}.title`)}
      description={t(`error.${ns}.description`)}
      primaryLabel={t("error.goHome")}
      secondaryLabel={t("error.retry")}
      onPrimaryAction={() => navigate("/")}
      onSecondaryAction={() => window.location.reload()}
      iconClassName="text-yellow-500"
    />
  );
}
