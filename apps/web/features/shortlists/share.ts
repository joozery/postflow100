import type { Lang, Translate } from "@/lib/i18n";
import { formatNumber, formatPrice } from "@/lib/format";
import type { SharedProperty } from "@/types";

/** The same limit as the API (`ShortlistIn`). */
export const MAX_PROPERTIES = 50;

export const shareUrl = (token: string) => `${window.location.origin}/s/${token}`;
export const lineShare = (url: string, text: string) =>
  `https://social-plugins.line.me/lineit/share?${new URLSearchParams({ url, text })}`;
export const facebookShare = (url: string) => `https://www.facebook.com/sharer/sharer.php?${new URLSearchParams({ u: url })}`;

/** Official accounts start with @; everyone else is reached by their own LINE ID. */
export function lineChat(lineId: string): string {
  const id = lineId.trim();
  return id.startsWith("@") ? `https://line.me/R/ti/p/${encodeURIComponent(id)}` : `https://line.me/ti/p/~${encodeURIComponent(id)}`;
}
export const phoneLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** One line per deal: a property for sale and for rent has two. */
export function prices(p: SharedProperty, t: Translate, lang: Lang): { deal: string; text: string }[] {
  const rent = { deal: t("listing.rent"), value: p.rentalPrice, unit: t("property.perMonth") };
  const sale = { deal: t(p.listingType === "lease_transfer" ? "listing.lease_transfer" : "listing.sale"), value: p.salePrice, unit: "" };
  const deals = p.listingType === "rent" ? [rent] : p.listingType === "sale_rent" ? [sale, rent] : [sale];
  return deals.filter((d) => d.value).map((d) => ({ deal: d.deal, text: `${formatPrice(d.value, lang)}${d.unit}` }));
}

export function shortFacts(p: SharedProperty, t: Translate, lang: Lang): string {
  const facts: [string, number | null | undefined][] = [["beds", p.bedrooms], ["baths", p.bathrooms], ["area", p.usableArea], ["land", p.landArea]];
  return facts.filter(([, value]) => value).map(([key, value]) => t(`shortlist.${key}`, { count: formatNumber(value!, lang) })).join(" · ");
}

export const place = (p: SharedProperty) => [p.subdistrict, p.district, p.province].filter(Boolean).join(", ");
