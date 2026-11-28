import { data, useNavigate } from "react-router";
import { SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ErrorPage } from "~/components/common/ErrorPage";
import { notFoundMeta } from "@/lib/seo";

export async function loader() {
  // A real 404 status, not a 200 carrying a "page introuvable" message:
  // search engines report the latter as a soft 404 and keep crawling it.
  return data(null, { status: 404 });
}

export function meta() {
  return notFoundMeta("Page");
}

export default function NotFoundPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <ErrorPage
      variant="404"
      icon={SearchX}
      code={t("notFound.code")}
      title={t("notFound.title")}
      description={t("notFound.description")}
      primaryLabel={t("notFound.goHome")}
      secondaryLabel={t("notFound.goBack")}
      onPrimaryAction={() => navigate("/")}
      onSecondaryAction={() => navigate(-1)}
      iconClassName="text-muted-foreground"
    />
  );
}
