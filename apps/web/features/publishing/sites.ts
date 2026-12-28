import type { Account, CatalogSite, Website } from "@/types";

/** Alive and about property, but their rules or a CAPTCHA leave the posting to a person. */
export const BY_HAND: Record<string, string> = {
  "facebook.com": "https://www.facebook.com/marketplace/create",
  "livinginsider.com": "https://www.livinginsider.com",
  "propertyhub.in.th": "https://propertyhub.in.th",
  "renthub.in.th": "https://www.renthub.in.th",
  "ddproperty.com": "https://www.ddproperty.com",
  "hipflat.co.th": "https://www.hipflat.co.th",
  "thaihometown.com": "https://www.thaihometown.com",
  "meezub.com": "https://www.meezub.com",
  "tperty.com": "https://www.tperty.com",
  "9teedin.com": "https://www.9teedin.com/post_create.php",
  "prakardproperty.com": "https://prakardproperty.com/th/properties/create",
  "dealbaan.com": "https://www.dealbaan.com",
  "acnaraproperty.com": "https://www.acnaraproperty.com",
  "toptenestate.com": "https://www.toptenestate.com",
};

/** One line of the catalog can name two addresses of the same service: the first one counts. */
export const siteUrl = (domain: string) => BY_HAND[domain] ?? `https://${domain.split(" / ")[0]}`;

/** `websites` are the ones the system can fill in; everything else worth visiting is by hand. */
export function sortSites(websites: Website[], catalog: CatalogSite[], accounts: Account[]) {
  const connected = new Set(accounts.filter((a) => a.status === "connected").map((a) => a.websiteKey));
  const known = new Map(catalog.filter((s) => s.key).map((s) => [s.key, s]));
  const on = websites.filter((w) => connected.has(w.key));
  // A trial that is not offered and has no working account is refused by the website itself.
  const unconnected = websites.filter((w) => !connected.has(w.key) && !w.isDemo && (!w.isTrial || known.get(w.key)?.canTrial));
  const automatic = new Set([...on, ...unconnected].map((w) => w.key));
  return {
    ready: on.filter((w) => !w.isTrial),
    trial: on.filter((w) => w.isTrial),
    unconnected,
    byHand: catalog.filter((s) => !(s.key && automatic.has(s.key)) && s.stage !== "ready" && (s.stage !== "unavailable" || s.domain in BY_HAND)),
  };
}
