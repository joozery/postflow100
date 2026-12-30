"use client";

import clsx from "clsx";
import { Check, Images, Loader2, RotateCcw } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import photo from "@/features/auth/river-view.jpg";
import { useI18n } from "@/lib/i18n";
import { HOME_SITES } from "./sites";

const PHOTOS = 10; // in the sample property
const STEP_MS = 450;

/** One sample property going out website by website, each taking as many photos as it allows. */
export function SitesBoard() {
  const { t } = useI18n();
  const board = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [done, setDone] = useState(4);
  const finished = done >= HOME_SITES.length;

  useEffect(() => {
    const sight = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setSeen(true); }, { threshold: 0.35 });
    sight.observe(board.current!);
    return () => sight.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || finished) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => setDone(still ? HOME_SITES.length : done + 1), still ? 0 : STEP_MS);
    return () => clearTimeout(timer);
  }, [seen, done, finished]);

  const sent = HOME_SITES.slice(0, done).reduce((sum, site) => sum + Math.min(PHOTOS, site.photos ?? PHOTOS), 0);
  return (
    <figure>
      <div ref={board} className="rounded-2xl bg-[linear-gradient(150deg,#1d4785,#0f1f3d_70%)] p-4 text-white shadow-[0_30px_70px_-34px_#0f1f3d] sm:p-6">
        <div className="mx-auto max-w-md rounded-xl bg-white p-3 text-[#0f1f3d]">
          <div className="flex gap-4">
            <Image src={photo} alt={t("home.demoPhoto")} sizes="120px" className="h-24 w-28 shrink-0 rounded-lg object-cover" />
            <div className="min-w-0 self-center">
              <p className="font-semibold">{t("home.ttP2")}</p>
              <p className="font-display text-2xl font-semibold tabular-nums">฿8,900,000</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-600"><Images className="size-4" aria-hidden />{t("home.stPhotos", { count: PHOTOS })}</p>
            </div>
          </div>
          <button type="button" disabled={!finished} onClick={() => setDone(0)} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#2a5fb8] font-semibold text-white enabled:hover:bg-[#214d97]">
            {finished ? <RotateCcw className="size-4" aria-hidden /> : <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}{t(finished ? "home.demoAgain" : "home.stPosting")}
          </button>
        </div>
        <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {/* A long name may only break between its words. */}
          {HOME_SITES.map(({ name, photos }, i) => (
            <li key={name} className={clsx("flex min-w-0 items-center gap-2.5 rounded-lg px-3 py-2.5 transition-colors duration-300 max-sm:last:col-span-2", i < done ? "bg-white text-[#0f1f3d]" : "bg-white/10")}>
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug font-semibold">{name.split(/(?=ระยอง|\.com)/).map((part) => <span key={part} className="inline-block">{part}</span>)}</p>
                <p className={clsx("text-[13px]", i < done ? "text-slate-600" : "text-blue-100")}>{t(photos === undefined ? "home.stAll" : photos ? "home.stMax" : "home.stText", { count: photos ?? 0 })}</p>
              </div>
              <span className={clsx("grid size-5 shrink-0 place-items-center rounded-full", i < done ? "bg-[#2a5fb8] text-white" : "border-2 border-white/30")}>{i < done && <Check className="size-3" strokeWidth={3.5} aria-hidden />}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 grid grid-cols-2 gap-2">
          {[["home.stDone", done, HOME_SITES.length], ["home.stSent", sent, 0]].map(([label, value, of]) => (
            <div key={label} className="rounded-lg bg-white/10 px-4 py-3">
              <dt className="text-sm text-blue-100">{t(String(label))}</dt>
              <dd className="font-display text-3xl font-semibold tabular-nums">{value}{!!of && <span className="text-lg text-blue-100"> / {of}</span>}</dd>
            </div>
          ))}
        </dl>
      </div>
      <figcaption className="mt-3 text-sm text-muted">{t("home.demoNote")}</figcaption>
    </figure>
  );
}
