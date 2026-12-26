"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import en from "@/messages/en.json";
import th from "@/messages/th.json";

export type Lang = "th" | "en";
export type Translate = (key: string, vars?: Record<string, string | number>) => string;

const messages: Record<Lang, Record<string, string>> = { th, en };

const I18n = createContext<{ lang: Lang; setLang: (lang: Lang) => void; t: Translate }>({
  lang: "th",
  setLang: () => {},
  t: (key) => key,
});

export function I18nProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [lang, setState] = useState<Lang>(initial);
  const setLang = useCallback((next: Lang) => {
    document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    setState(next);
  }, []);
  const t = useCallback<Translate>(
    (key, vars) => {
      let text = messages[lang][key] ?? messages.en[key] ?? key;
      for (const [name, value] of Object.entries(vars ?? {})) text = text.replaceAll(`{${name}}`, String(value));
      return text;
    },
    [lang],
  );
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

export const useI18n = () => useContext(I18n);
