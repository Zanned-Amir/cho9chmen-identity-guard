// app/pages/errors/ForbiddenPage.tsx
import { privateMeta } from "@/lib/seo";
import { useNavigate } from "react-router";
import { ShieldX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ErrorPage } from "@/components/common/ErrorPage";

/** Private or transactional: kept out of search results, with no
 * canonical. */
export function meta() {
  return privateMeta();
}

export async function loader() {
  return null;
}

export default function ForbiddenPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <ErrorPage
      variant="403"
      icon={ShieldX}
      code={t("forbidden.code")}
      title={t("forbidden.title")}
      description={t("forbidden.description")}
      primaryLabel={t("forbidden.goHome")}
      secondaryLabel={t("forbidden.goBack")}
      onPrimaryAction={() => navigate("/")}
      onSecondaryAction={() => navigate(-1)}
      iconClassName="text-red-500"
    />
  );
}
