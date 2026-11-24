import React from "react";
import { I18nContext, translations, type Lang } from "./i18n";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = React.useState<Lang>(() => {
    const stored = localStorage.getItem("bf_lang");
    if (stored === "en" || stored === "fr" || stored === "es" || stored === "de" || stored === "it" || stored === "pt") return stored;
    return "fr";
  });

  React.useEffect(() => {
    localStorage.setItem("bf_lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const t = React.useCallback((key: string, params?: Record<string, string | number>) => {
    let val = translations[lang]?.[key] ?? translations.fr?.[key] ?? translations.en?.[key] ?? "";
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        val = val.replace(`{${k}}`, String(v));
      }
    }
    return val;
  }, [lang]);

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}