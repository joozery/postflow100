"use client";

import clsx from "clsx";
import { Check, Eye, Link2, MousePointerClick, Users } from "lucide-react";
import * as m from "motion/react-m";
import Image from "next/image";
import { useState } from "react";
import river from "@/features/auth/river-view.jpg";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import apartment from "./rooms/apartment.jpg";
import bedroomCorner from "./rooms/bedroom-corner.jpg";
import bedroomWarm from "./rooms/bedroom-warm.jpg";
import bedroom from "./rooms/bedroom.jpg";
import dining from "./rooms/dining.jpg";
import kitchenWide from "./rooms/kitchen-wide.jpg";
import kitchen from "./rooms/kitchen.jpg";
import lounge from "./rooms/lounge.jpg";
import studio from "./rooms/studio.jpg";

// Sample condos for rent, all within the budget the customer asks for.
const ROOMS = [
  { photo: bedroom, th: "อโศก", en: "Asok", beds: 1, area: 35, price: 25_000 },
  { photo: river, th: "พระราม 3", en: "Rama 3", beds: 1, area: 45, price: 30_000 },
  { photo: lounge, th: "ทองหล่อ", en: "Thong Lo", beds: 1, area: 32, price: 27_000 },
  { photo: dining, th: "สาทร", en: "Sathon", beds: 2, area: 52, price: 30_000 },
  { photo: studio, th: "อ่อนนุช", en: "On Nut", beds: 1, area: 28, price: 15_000 },
  { photo: kitchen, th: "พร้อมพงษ์", en: "Phrom Phong", beds: 1, area: 38, price: 28_000 },
  { photo: bedroomWarm, th: "เอกมัย", en: "Ekkamai", beds: 1, area: 34, price: 23_000 },
  { photo: apartment, th: "พระโขนง", en: "Phra Khanong", beds: 2, area: 56, price: 29_000 },
  { photo: kitchenWide, th: "รัชดา", en: "Ratchada", beds: 2, area: 50, price: 26_000 },
  { photo: bedroomCorner, th: "อารีย์", en: "Ari", beds: 1, area: 36, price: 24_000 },
];
const VIEWS = ["line", "facebook", "page"] as const;
const LOOK = {
  line: { room: "bg-[#9db7d5]", mine: "bg-[#8de055] text-[#0f1f3d]" },
  facebook: { room: "bg-white", mine: "bg-[#2a5fb8] text-white" },
};

/** Pick rooms on the left; the chat, and the page the customer opens, follow on the right. */
export function Shortlist() {
  const { t, lang } = useI18n();
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => new Set([0, 1, 2, 5]));
  const [view, setView] = useState<(typeof VIEWS)[number]>("line");
  const rooms = ROOMS.filter((_, i) => picked.has(i));
  const count = rooms.length;
  const baht = (n: number) => `฿${formatNumber(n, lang)}`;
  const name = (room: (typeof ROOMS)[number]) => t("home.slRoom", { place: room[lang] });
  const facts = (room: (typeof ROOMS)[number]) => t("home.slFacts", { beds: room.beds, area: room.area });
  const toggle = (i: number) => setPicked((old) => {
    const next = new Set(old);
    if (!next.delete(i)) next.add(i);
    return next;
  });

  return (
    <figure>
      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:gap-8">
        <div className="flex min-w-0 flex-col rounded-2xl bg-white p-4 shadow-[0_24px_60px_-32px_#0f1f3d99] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <h3 className="text-lg font-semibold">{t("home.slPick")}</h3>
            <p role="status" className="font-semibold text-[#2a5fb8] tabular-nums">{t("home.slCount", { count, total: ROOMS.length })}</p>
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {ROOMS.map((room, i) => {
              const on = picked.has(i);
              return (
                <li key={room.en}>
                  <button type="button" aria-pressed={on} onClick={() => toggle(i)} className={clsx("flex h-full w-full items-center gap-3 rounded-xl border p-2 text-left transition-colors", on ? "border-[#2a5fb8] bg-[#eef4fb]" : "border-line hover:border-slate-400")}>
                    <Image src={room.photo} alt="" sizes="240px" className="h-16 w-20 shrink-0 lg:max-xl:w-14 rounded-lg object-cover" />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-semibold">{name(room)}</span>
                      <span className="block font-medium text-[#2a5fb8]">{baht(room.price)}</span>
                      <span className="block text-slate-600">{facts(room)}</span>
                    </span>
                    <span className={clsx("mr-1 grid size-6 shrink-0 place-items-center rounded-md", on ? "bg-[#2a5fb8] text-white" : "border-2 border-slate-300")}>{on && <Check className="size-4" strokeWidth={3} aria-hidden />}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-4">
            <p className="font-semibold">{t("home.slSeen")}</p>
            <p className="flex items-center gap-2"><Eye className="size-5 text-[#2a5fb8]" aria-hidden />{t("home.slOpens", { count: 7 })}</p>
            <p className="flex items-center gap-2"><Users className="size-5 text-[#2a5fb8]" aria-hidden />{t("home.slPeople", { count: 3 })}</p>
          </div>
        </div>

        <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-[0_24px_60px_-32px_#0f1f3d99]">
          <div role="group" aria-label={t("home.slWhere")} className="grid grid-cols-3 gap-1 bg-[#0f1f3d] p-1.5 text-sm font-semibold text-white">
            {VIEWS.map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={clsx("h-11 rounded-lg px-1 transition-colors", view === v ? "bg-white text-[#0f1f3d]" : "hover:bg-white/15")}>{t(`home.sl_${v}`)}</button>)}
          </div>
          {view === "page" ? (
            <div className="h-[31rem] overflow-y-auto p-4 lg:h-0 lg:min-h-[31rem] lg:grow" tabIndex={0} role="region" aria-label={t("home.sl_page")}>
              <p className="font-display text-xl font-semibold">{t("home.slTitle")}</p>
              <p className="text-sm text-slate-600">{count ? t("home.slTotal", { count }) : t("home.slNone")}</p>
              <ul className="mt-4 grid grid-cols-2 gap-3">
                {rooms.map((room) => (
                  <li key={room.en} className="overflow-hidden rounded-xl border border-line text-sm">
                    <Image src={room.photo} alt="" sizes="200px" className="aspect-[1.35] w-full object-cover" />
                    <div className="p-2.5">
                      <p className="font-semibold">{baht(room.price)}<span className="font-normal text-slate-600">{t("home.slMonth")}</span></p>
                      <p>{name(room)}</p>
                      <p className="text-slate-600">{facts(room)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className={clsx("flex h-[31rem] flex-col gap-4 p-4 text-sm lg:h-0 lg:min-h-[31rem] lg:grow", LOOK[view].room)}>
              <p className={clsx("max-w-[85%] self-start rounded-2xl rounded-tl-sm px-4 py-2.5 leading-[1.6]", view === "line" ? "bg-white" : "bg-slate-100")}>{t("home.slAsk")}</p>
              {count ? (
                <>
                  <p className={clsx("max-w-[85%] self-end rounded-2xl rounded-tr-sm px-4 py-2.5 leading-[1.6]", LOOK[view].mine)}>{t("home.slReply", { count })}</p>
                  <m.button key={view} type="button" initial={{ opacity: 0, y: 18, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 22 }} onClick={() => setView("page")} className="w-[85%] self-end overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition-shadow hover:shadow-lg">
                    <span className={clsx("grid h-44 gap-0.5", count === 1 ? "grid-cols-1" : "grid-cols-2", count > 2 && "grid-rows-2")}>
                      {rooms.slice(0, 4).map((room, i) => (
                        <span key={room.en} className={clsx("relative overflow-hidden", count === 3 && i === 0 && "row-span-2")}>
                          <Image src={room.photo} alt="" fill sizes="180px" className="object-cover" />
                          {i === 3 && count > 4 && <span className="absolute inset-0 grid place-items-center bg-[#0f1f3d99] text-xl font-semibold text-white">+{count - 4}</span>}
                        </span>
                      ))}
                    </span>
                    <span className="block p-3.5">
                      <span className="block text-base font-semibold">{t("home.slTitle")}</span>
                      <span className="block text-slate-600">{t("home.slTotal", { count })} · {t("home.slFrom", { price: baht(Math.min(...rooms.map((r) => r.price))) })}</span>
                      <span className="mt-2 flex items-center gap-1.5 font-semibold text-[#2a5fb8]"><MousePointerClick className="size-4" aria-hidden />{t("home.slOpen")}</span>
                    </span>
                  </m.button>
                </>
              ) : <p className="m-auto flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-slate-600"><Link2 className="size-5" aria-hidden />{t("home.slNone")}</p>}
            </div>
          )}
        </div>
      </div>
      <figcaption className="mt-4 text-sm text-slate-600">{t("home.slNote")}</figcaption>
    </figure>
  );
}
