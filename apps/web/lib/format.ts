import type { Lang } from "./i18n";

const locale = (lang: Lang) => (lang === "th" ? "th-TH" : "en-GB");

export const formatNumber = (value: number, lang: Lang) => new Intl.NumberFormat(locale(lang)).format(value);

export function formatPrice(value: number | null | undefined, lang: Lang): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat(locale(lang), { style: "currency", currency: "THB", maximumFractionDigits: 0 }).format(value);
}

export function formatDate(value: string | null | undefined, lang: Lang, time = true): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale(lang), {
    dateStyle: "medium",
    ...(time ? { timeStyle: "short" } : {}),
    timeZone: "Asia/Bangkok",
  }).format(new Date(value));
}

export function formatDuration(from: string | null, to: string | null, now = Date.now()): string {
  if (!from) return "—";
  const seconds = Math.max(0, Math.round(((to ? Date.parse(to) : now) - Date.parse(from)) / 1000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
