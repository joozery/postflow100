"use client";

import { ArrowLeft, ArrowRight, Check, LayoutGrid, MapPin } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { SharedDetail as Data } from "@/types";
import { Gallery } from "./gallery";
import { place, prices } from "./share";
import { ContactCard, SharedFrame, useVisit } from "./shared-parts";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="border-t border-line pt-6"><h2 className="mb-3 text-lg font-semibold">{title}</h2>{children}</section>;
}

export function SharedDetail({ token, data, counted }: { token: string; data: Data; counted: boolean }) {
  const { t, lang } = useI18n();
  const p = data.property;
  useVisit(token, counted, p.id);
  const base = `/s/${token}`;
  const title = p.title || p.projectName || p.code || "";
  const number = (value?: number | null) => (value ? formatNumber(value, lang) : null);
  const facts: [string, string | null | undefined][] = [
    [t("property.propertyType"), p.propertyType && t(`type.${p.propertyType}`)],
    [t("property.projectName"), p.projectName],
    [t("property.building"), p.building],
    [t("shortlist.floor"), number(p.floorNumber)],
    [t("property.bedrooms"), number(p.bedrooms)],
    [t("property.bathrooms"), number(p.bathrooms)],
    [t("property.parkingSpaces"), number(p.parkingSpaces)],
    [t("property.usableArea"), number(p.usableArea)],
    [t("property.landArea"), number(p.landArea)],
    [t("property.code"), p.code],
  ];
  const step = "flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 font-medium hover:border-slate-400";
  const pinned = p.latitude != null && p.longitude != null;
  return (
    <SharedFrame data={data} home={base}>
      <div className="mb-4 flex items-center justify-between gap-3 text-sm">
        <Link href={base} className="flex h-10 items-center gap-2 font-medium text-[#2a5fb8] hover:underline"><LayoutGrid className="size-4" aria-hidden />{t("shortlist.backAll", { count: data.total })}</Link>
        <span className="text-slate-600 tabular-nums">{t("shortlist.position", { position: data.position, total: data.total })}</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-10">
        <div className="min-w-0"><Gallery key={p.id} images={p.images} title={title} /></div>
        <div className="min-w-0 lg:row-span-2">
          <div className="space-y-6 lg:sticky lg:top-6">
            <div>
              <h1 className="text-2xl font-semibold text-balance">{title}</h1>
              {place(p) && <p className="mt-2 flex items-start gap-1.5 text-slate-600"><MapPin className="mt-1 size-4 shrink-0" aria-hidden />{place(p)}</p>}
              <dl className="mt-4 space-y-1">
                {prices(p, t, lang).map((x) => (
                  <div key={x.deal} className="flex items-baseline gap-3">
                    <dt className="font-medium text-[#2a5fb8]">{x.deal}</dt>
                    <dd className="text-2xl font-semibold tabular-nums">{x.text}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="max-lg:hidden"><ContactCard contact={data.contact} /></div>
          </div>
        </div>
        <div className="min-w-0 space-y-6">
          <Section title={t("shortlist.details")}>
            <dl className="grid gap-x-8 sm:grid-cols-2">
              {facts.filter(([, value]) => value).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-line py-2.5"><dt className="text-slate-600">{label}</dt><dd className="text-right font-medium break-words">{value}</dd></div>
              ))}
            </dl>
          </Section>
          {p.description && <Section title={t("property.description")}><p className="leading-[1.8] break-words whitespace-pre-line">{p.description}</p></Section>}
          {!!p.facilities?.length && (
            <Section title={t("shortlist.facilities")}>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">{p.facilities.map((f) => <li key={f} className="flex items-start gap-2"><Check className="mt-1 size-4 shrink-0 text-[#2a5fb8]" aria-hidden />{f}</li>)}</ul>
            </Section>
          )}
          {!!p.nearbyLocations?.length && (
            <Section title={t("shortlist.nearby")}>
              <ul>{p.nearbyLocations.map((n, i) => <li key={i} className="flex justify-between gap-4 border-b border-line py-2.5"><span>{n.name}</span>{n.distanceKm != null && <span className="shrink-0 text-slate-600">{t("shortlist.km", { count: formatNumber(n.distanceKm, lang) })}</span>}</li>)}</ul>
            </Section>
          )}
          {(p.address || pinned) && (
            <Section title={t("property.location")}>
              {p.address && <p className="mb-3">{p.address}</p>}
              {pinned && <a href={`https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`} target="_blank" rel="noreferrer" className={`${step} w-fit`}><MapPin className="size-4" aria-hidden />{t("shortlist.openMap")}</a>}
            </Section>
          )}
          <div className="lg:hidden"><ContactCard contact={data.contact} /></div>
          {data.total > 1 && (
            <nav className="flex justify-between gap-3 border-t border-line pt-6">
              {data.previousId ? <Link href={`${base}/${data.previousId}`} className={step}><ArrowLeft className="size-4" aria-hidden />{t("shortlist.previous")}</Link> : <span />}
              {data.nextId && <Link href={`${base}/${data.nextId}`} className={step}>{t("shortlist.next")}<ArrowRight className="size-4" aria-hidden /></Link>}
            </nav>
          )}
        </div>
      </div>
    </SharedFrame>
  );
}
