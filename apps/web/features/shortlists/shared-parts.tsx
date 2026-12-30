"use client";

import { MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { API_URL } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { SharedHeader, ShortlistContact } from "@/types";
import { lineChat, phoneLink } from "./share";

/** Tell the sender that the link was opened: once per visit, plus which properties were looked at. */
export function useVisit(token: string, counted: boolean, propertyId?: string) {
  useEffect(() => {
    if (!counted) return;
    let visitorId: string, opened: boolean;
    try {
      visitorId = localStorage.getItem("visitor") ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem("visitor", visitorId);
      opened = !sessionStorage.getItem(`opened:${token}`);
      sessionStorage.setItem(`opened:${token}`, "1");
    } catch {
      return; // storage is blocked: the page still works, the visit is not counted
    }
    if (!opened && !propertyId) return;
    void fetch(`${API_URL}/api/v1/public/shortlists/${encodeURIComponent(token)}/views`, {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitorId, opened, propertyId }),
    }).catch(() => {});
  }, [token, counted, propertyId]);
}

const hasContact = (c: ShortlistContact) => !!(c.phone || c.lineId);

export function ContactButtons({ contact }: { contact: ShortlistContact }) {
  const { t } = useI18n();
  const button = "flex h-12 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold whitespace-nowrap text-white";
  return (
    <div className="flex gap-2">
      {contact.phone && <a href={phoneLink(contact.phone)} className={`${button} bg-[#0f1f3d] hover:bg-[#1c3563]`}><Phone className="size-5" aria-hidden />{t("shortlist.call")}</a>}
      {contact.lineId && <a href={lineChat(contact.lineId)} target="_blank" rel="noreferrer" className={`${button} bg-[#057a37] hover:bg-[#04632c]`}><MessageCircle className="size-5" aria-hidden />{t("shortlist.chat")}</a>}
    </div>
  );
}

/** The contact in full, for wide screens and for the end of the page. */
export function ContactCard({ contact }: { contact: ShortlistContact }) {
  const { t } = useI18n();
  if (!hasContact(contact)) return null;
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <h2 className="text-lg font-semibold">{t("shortlist.contactOf")}</h2>
      {contact.name && <p className="mt-1">{contact.name}</p>}
      <p className="mb-4 text-slate-600">{[contact.phone, contact.lineId && `LINE: ${contact.lineId}`].filter(Boolean).join(" · ")}</p>
      <ContactButtons contact={contact} />
    </section>
  );
}

export function SharedFrame({ data, home, children }: { data: SharedHeader; home: string; children: ReactNode }) {
  const { t, lang, setLang } = useI18n();
  const { name, logoUrl } = data.organization;
  return (
    <div className="min-h-screen bg-[#f5f8fc] text-base text-[#0f1f3d]">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href={home} className="flex min-w-0 items-center gap-3 font-semibold">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed URL */}
            {logoUrl && <img src={logoUrl} alt="" className="h-10 max-w-32 object-contain" />}
            <span className="truncate">{name}</span>
          </Link>
          <button type="button" onClick={() => setLang(lang === "th" ? "en" : "th")} aria-label={t("shortlist.language")} className="h-10 shrink-0 rounded-lg px-3 text-sm font-semibold hover:bg-slate-100">
            {lang === "th" ? "EN" : "ไทย"}
          </button>
        </div>
      </header>
      <main className={`mx-auto max-w-6xl px-4 py-6 sm:py-10 ${hasContact(data.contact) ? "max-lg:pb-28" : ""}`}>{children}</main>
      {hasContact(data.contact) && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"><ContactButtons contact={data.contact} /></div>
      )}
    </div>
  );
}
