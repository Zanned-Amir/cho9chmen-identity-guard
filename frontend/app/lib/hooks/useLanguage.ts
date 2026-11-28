import { useTranslation } from "react-i18next";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
  { code: "ar", label: "العربية" },
] as const;

export type LangCode = (typeof LANGUAGES)[number]["code"];

export function useLanguage() {
  const { i18n } = useTranslation();

  const currentLang = i18n.language as LangCode;

  const changeLang = (code: LangCode) => {
    i18n.changeLanguage(code);
    // handle RTL for Arabic
    document.documentElement.dir = code === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = code;
  };

  return { currentLang, changeLang, LANGUAGES };
}
