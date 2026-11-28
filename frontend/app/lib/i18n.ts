// app/lib/i18n.ts
import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";

import en from "@/locales/en/en.json";
import fr from "@/locales/fr/fr.json";

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      fr: { translation: fr },
    },
    fallbackLng: "en",
    detection: {
      order: ["localStorage", "navigator"], // check localStorage first
      caches: ["localStorage"], // save to localStorage
    },
    interpolation: { escapeValue: false },
  });

export default i18n;
