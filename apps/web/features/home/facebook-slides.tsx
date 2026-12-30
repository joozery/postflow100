"use client";

import { ChevronLeft, ChevronRight, Copy, Users } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import river from "@/features/auth/river-view.jpg";
import { useI18n } from "@/lib/i18n";
import bedroom from "./rooms/bedroom.jpg";
import dining from "./rooms/dining.jpg";
import kitchen from "./rooms/kitchen.jpg";
import lounge from "./rooms/lounge.jpg";
import pool from "./rooms/pool.jpg";

// Laid out like the text FacebookPost writes, which is in Thai whatever the interface language.
const POST = ["คอนโดวิวแม่น้ำ 1 ห้องนอน", "ขาย 8,900,000 บาท", "ทำเล: คลองสาน กรุงเทพมหานคร", "1 ห้องนอน · 1 ห้องน้ำ · 45 ตร.ม.", "รหัสทรัพย์: A1022"];
// Each group opens with another photo of the same home.
const PHOTOS = [river, bedroom, kitchen, pool, dining, lounge];
const SLIDE_MS = 3000;

const Post = () => <div lang="th" className="space-y-0.5 text-sm leading-[1.7]">{POST.map((line, i) => <p key={line} className={i ? undefined : "font-semibold"}>{line}</p>)}</div>;

/** One prepared text, then the same post in group after group. The groups slide by until someone takes over. */
export function FacebookSlides() {
  const { t } = useI18n();
  const list = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const [auto, setAuto] = useState(true);

  const move = (way: 1 | -1) => {
    const el = list.current!;
    const card = el.children[1] as HTMLElement;
    const step = card.offsetLeft - (el.children[0] as HTMLElement).offsetLeft;
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: way * step, behavior: smooth ? "smooth" : "auto" });
  };
  const look = () => {
    const el = list.current!;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };

  useEffect(() => {
    if (!auto || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = list.current!;
    let seen = false;
    const sight = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; }, { threshold: 0.5 });
    sight.observe(el);
    const timer = setInterval(() => {
      if (!seen) return;
      // It runs through once and rests on the last group.
      if (el.scrollLeft + el.clientWidth > el.scrollWidth - 8) setAuto(false);
      else move(1);
    }, SLIDE_MS);
    return () => {
      clearInterval(timer);
      sight.disconnect();
    };
  }, [auto]);

  const stop = () => setAuto(false);
  const arrow = "grid size-11 place-items-center rounded-full bg-white text-[#0f1f3d] transition-opacity hover:bg-[#f1f5fa] disabled:opacity-40";
  return (
    <figure onPointerEnter={stop} onPointerDown={stop} onFocusCapture={stop}>
      <div className="grid gap-6 overflow-hidden rounded-2xl bg-[#b9d9f0] py-6 sm:py-8 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-8 lg:pl-8">
        <div className="mx-4 self-center rounded-xl bg-[linear-gradient(135deg,#1d4785,#14284d)] p-5 text-white shadow-[0_16px_40px_-16px_#0f1f3d80] sm:mx-8 lg:mx-0">
          <p className="mb-3 font-semibold text-[#b9d9f0]">{t("home.fbReady")}</p>
          <Post />
          <span className="mt-5 flex h-11 items-center justify-center gap-2 rounded-lg bg-white font-semibold text-[#0f1f3d]"><Copy className="size-4" aria-hidden />{t("facebook.copy")}</span>
        </div>
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-4 px-4 sm:px-8 lg:pl-0">
            <p className="font-semibold">{t("home.fbSame")}</p>
            <div className="flex shrink-0 gap-2">
              <button type="button" aria-label={t("common.previous")} disabled={edge.start} onClick={() => move(-1)} className={arrow}><ChevronLeft className="size-5" aria-hidden /></button>
              <button type="button" aria-label={t("common.next")} disabled={edge.end} onClick={() => move(1)} className={arrow}><ChevronRight className="size-5" aria-hidden /></button>
            </div>
          </div>
          <ul ref={list} onScroll={look} tabIndex={0} aria-label={t("home.fbSame")} className="mt-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-6 sm:scroll-px-8 sm:px-8 lg:scroll-pl-0 lg:pl-0">
            {PHOTOS.map((photo, i) => (
              <li key={i} className="w-[17rem] shrink-0 snap-start overflow-hidden last:snap-end rounded-xl bg-white shadow-[0_14px_28px_-16px_#0f1f3d80]">
                <div className="flex items-center gap-3 p-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#dfe9f5] text-[#2a5fb8]"><Users className="size-5" aria-hidden /></span>
                  <div className="min-w-0 text-sm">
                    <p className="truncate font-semibold">{t(`home.fbGroup${i + 1}`)}</p>
                    <p className="text-slate-600">{t("home.fbYou")}</p>
                  </div>
                </div>
                <div className="px-4 pb-3"><Post /></div>
                <Image src={photo} alt={t(`home.fbPhoto${i + 1}`)} sizes="272px" className="aspect-[1.9] w-full object-cover" />
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-muted">{t("home.fbNote")}</figcaption>
    </figure>
  );
}
