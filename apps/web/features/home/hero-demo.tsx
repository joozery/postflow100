"use client";

import clsx from "clsx";
import { Check, RotateCcw } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import photo from "@/features/auth/river-view.jpg";
import { useI18n } from "@/lib/i18n";
import { HOME_SITES } from "./sites";

const SITES = HOME_SITES.slice(0, 12).map((site) => site.name);
const STEP_MS = 650;

/** One sample listing reaching website after website. It plays once, then waits to be asked again. */
export function HeroDemo() {
  const { t } = useI18n();
  const [done, setDone] = useState(3);
  const finished = done >= SITES.length;

  useEffect(() => {
    if (finished) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => setDone(still ? SITES.length : done + 1), still ? 0 : STEP_MS);
    return () => clearTimeout(timer);
  }, [done, finished]);

  return (
    <div>
      <div className="grid sm:grid-cols-[1.15fr_1fr] sm:items-center">
        <figure className="relative overflow-hidden rounded-2xl bg-[#0f1f3d] sm:h-[500px]">
          <Image src={photo} alt={t("home.demoPhoto")} preload sizes="(min-width: 1024px) 400px, 100vw" className="aspect-[1.35] h-full w-full object-cover object-[62%_50%] sm:aspect-auto" />
          <figcaption className="absolute inset-x-0 bottom-0 bg-[linear-gradient(transparent,#0f1f3de6_45%)] px-5 pt-20 pb-14 text-white sm:pr-20 sm:pb-6">
            <span className="block text-lg font-semibold">{t("home.ttP2")}</span>
            <span className="font-display block text-3xl font-semibold tabular-nums">฿8,900,000</span>
          </figcaption>
        </figure>
        <div className="relative mx-3 -mt-9 rounded-2xl bg-white p-4 text-[#0f1f3d] shadow-[0_24px_60px_-20px_#0f1f3d99] sm:mx-0 sm:mt-0 sm:-ml-14 sm:p-5">
          <p className="font-semibold tabular-nums">{t("home.demoCount", { done, count: SITES.length })}</p>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#dfe9f5]" aria-hidden>
            <div className="h-full origin-left rounded-full bg-[#2a5fb8] transition-transform duration-500 motion-reduce:transition-none" style={{ transform: `scaleX(${done / SITES.length})` }} />
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-x-3 sm:grid-cols-1">
            {SITES.map((site, i) => (
              <li key={site} className="flex h-8 items-center justify-between gap-1.5 text-[13px] sm:text-sm">
                <span className={clsx("truncate transition-colors duration-300", i < done ? "font-medium" : "text-slate-500")}>{site}</span>
                <span className={clsx("grid size-4 shrink-0 sm:size-5 place-items-center rounded-full transition-colors duration-300", i < done ? "bg-[#2a5fb8] text-white" : i === done ? "border-2 border-[#2a5fb8]" : "border-2 border-slate-200")}>
                  {i < done && <Check className="size-3" strokeWidth={3.5} aria-hidden />}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-3 flex min-h-11 items-center justify-between gap-4 text-sm text-white">
        <p>{t("home.demoNote")}</p>
        <button type="button" onClick={() => setDone(0)} disabled={!finished} className={clsx("inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-white px-4 font-semibold text-[#0f1f3d] hover:bg-[#dfe9f5]", !finished && "invisible")}>
          <RotateCcw className="size-4" aria-hidden />{t("home.demoAgain")}
        </button>
      </div>
    </div>
  );
}
