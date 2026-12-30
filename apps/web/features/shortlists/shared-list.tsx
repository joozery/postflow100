"use client";

import Link from "next/link";
import { PropertyPhoto } from "@/features/properties/property-photo";
import { useI18n } from "@/lib/i18n";
import type { SharedList as Data } from "@/types";
import { place, prices, shortFacts } from "./share";
import { ContactCard, SharedFrame, useVisit } from "./shared-parts";

export function SharedList({ token, data, counted }: { token: string; data: Data; counted: boolean }) {
  const { t, lang } = useI18n();
  useVisit(token, counted);
  const base = `/s/${token}`;
  return (
    <SharedFrame data={data} home={base}>
      <h1 className="text-2xl font-semibold text-balance sm:text-3xl">{data.title}</h1>
      {data.message && <p className="mt-2 max-w-3xl leading-[1.7] whitespace-pre-line text-slate-700">{data.message}</p>}
      {data.properties.length ? (
        <>
          <p className="mt-2 text-slate-600">{t("shortlist.count", { count: data.properties.length })}</p>
          <ul className="my-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {data.properties.map((p) => (
              <li key={p.id}>
                <Link href={`${base}/${p.id}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition-shadow hover:shadow-lg">
                  <span className="block aspect-[4/3] overflow-hidden"><PropertyPhoto src={p.coverUrl} alt={p.title ?? ""} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none" /></span>
                  <span className="flex flex-1 flex-col gap-1 p-4">
                    {prices(p, t, lang).map((x) => (
                      <span key={x.deal} className="text-lg font-semibold tabular-nums"><span className="mr-2 text-sm font-medium text-[#2a5fb8]">{x.deal}</span>{x.text}</span>
                    ))}
                    <span className="line-clamp-2 font-medium">{p.title || p.projectName || p.code}</span>
                    <span className="text-sm text-slate-600">{shortFacts(p, t, lang)}</span>
                    <span className="text-sm text-slate-600">{place(p)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="my-6 rounded-2xl border border-line bg-white px-6 py-12 text-center">
          <p className="text-lg font-semibold">{t("shortlist.gone")}</p>
          <p className="mt-1 text-slate-600">{t("shortlist.goneHint")}</p>
        </div>
      )}
      <div className="max-w-md"><ContactCard contact={data.contact} /></div>
    </SharedFrame>
  );
}
