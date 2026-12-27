"use client";

import clsx from "clsx";
import { ArrowRight, MessageCircle, Plus } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import { Brand } from "@/components/brand";
import { LinkButton } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { Opening } from "./opening";
import propertyEn from "./shots/property-en.webp";
import propertyTh from "./shots/property-th.webp";
import queueEn from "./shots/queue-en.webp";
import queueTh from "./shots/queue-th.webp";
import reportEn from "./shots/report-en.webp";
import reportTh from "./shots/report-th.webp";
import sitesEn from "./shots/sites-en.webp";
import sitesTh from "./shots/sites-th.webp";
import { createSound, type Sound } from "./sound";
import { Timetable } from "./timetable";

/** Screens of the real app, filled with sample data. */
const SHOTS = {
  th: { steps: [propertyTh, sitesTh, queueTh], report: reportTh },
  en: { steps: [propertyEn, sitesEn, queueEn], report: reportEn },
};
const LINE = `https://line.me/R/ti/p/${encodeURIComponent("@890asoie")}`;
const NAV = [["#how", "navHow"], ["#try", "navTry"], ["#report", "navReport"], ["#features", "navFeatures"], ["#faq", "navFaq"]] as const;

const wrap = "mx-auto w-full max-w-[1180px] px-5 sm:px-8";
const space = "scroll-mt-16 py-20 lg:py-28";
// The blues and the slant both come from the logo.
const blue = "bg-[linear-gradient(100deg,#0030c4,#0a62f5_52%,#58bfff)]";

/** Thai has spaces between phrases, not words, so a heading should only break at its spaces. */
const phrases = (text: string) => (/[฀-๿]/.test(text) ? text.split(" ").map((part, i) => <span key={i}>{i > 0 && " "}<span className="inline-block">{part}</span></span>) : text);

const Heading = ({ children, className }: { children: string; className?: string }) => (
  <h2 className={clsx("text-3xl leading-[1.35] font-bold text-balance lg:text-[2.5rem] lg:leading-[1.3]", className)}>{phrases(children)}</h2>
);

function Shot({ src, alt, sizes, className }: { src: StaticImageData; alt: string; sizes: string; className?: string }) {
  return <Image src={src} alt={alt} sizes={sizes} quality={90} className={clsx("h-auto w-full", className)} />;
}

export function Home() {
  const { t, lang, setLang } = useI18n();
  const shots = SHOTS[lang];
  const sound = useRef<Sound | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  // Silent until somebody asks for sound.
  async function toggleSound() {
    const old = sound.current;
    sound.current = null;
    setPlaying(false);
    setFailed(false);
    if (old) return old.stop();
    try {
      const made = createSound();
      sound.current = made;
      await made.start();
      setPlaying(sound.current === made);
    } catch {
      sound.current = null;
      setFailed(true);
    }
  }
  useEffect(() => {
    const hide = () => {
      if (!document.hidden) return;
      void sound.current?.stop();
      sound.current = null;
      setPlaying(false);
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      void sound.current?.stop();
      sound.current = null;
    };
  }, []);
  return (
    <div className="overflow-x-clip bg-surface text-base">
      <header className="fixed inset-x-0 top-0 z-30 border-b border-white/10 bg-sidebar text-white">
        <div className="mx-auto flex h-16 w-full max-w-[1500px] items-center gap-2 px-5 sm:gap-3 sm:px-10">
          <div className="shrink-0"><Brand dark /></div>
          <nav aria-label="main" className="mx-auto hidden gap-7 text-sm font-medium text-blue-100 lg:flex">
            {NAV.map(([href, key]) => <a key={key} href={href} className="hover:text-white">{t(`home.${key}`)}</a>)}
          </nav>
          <button type="button" className="ml-auto px-2 py-2 text-xs font-semibold lg:ml-0" onClick={() => setLang(lang === "th" ? "en" : "th")}>{lang === "th" ? "EN" : "ไทย"}</button>
          <LinkButton href="/login" variant="ghost" className="text-sm hover:!bg-white/10">{t("auth.signIn")}</LinkButton>
          <span className="hidden sm:block"><LinkButton href="/register" variant="primary" className="text-sm">{t("home.start")}</LinkButton></span>
        </div>
      </header>

      <main>
        <Opening sound={sound} playing={playing} failed={failed} onSound={() => void toggleSound()}>
          <section id="how" className="relative scroll-mt-16 py-20 lg:py-28">
            <div className={clsx(wrap, "grid gap-12 lg:grid-cols-[1fr_1.9fr] lg:gap-16")}>
              <div>
                <div className="lg:sticky lg:top-28">
                  <Heading>{t("home.howTitle")}</Heading>
                  <p className="mt-5 leading-relaxed text-blue-100">{t("home.howText")}</p>
                  <p className="mt-5 text-sm text-blue-200/80">{t("home.sample")}</p>
                </div>
              </div>
              <ol className="space-y-20 lg:space-y-32">
                {shots.steps.map((shot, i) => (
                  <li key={i} data-step>
                    <div className="flex items-baseline gap-5">
                      <span className="text-6xl leading-none font-extrabold text-sky-300 tabular-nums" aria-hidden>{i + 1}</span>
                      <div>
                        <h3 className="text-2xl leading-snug font-semibold">{t(`home.step${i + 1}`)}</h3>
                        <p className="mt-2 max-w-xl leading-relaxed text-blue-100">{t(`home.step${i + 1}Text`)}</p>
                      </div>
                    </div>
                    <div className="mt-7 overflow-hidden rounded-xl bg-surface shadow-2xl shadow-black/60">
                      {/* On a phone the left part is shown large enough to read. */}
                      <Shot src={shot} alt={t(`home.step${i + 1}`)} sizes="(min-width: 1024px) 720px, 160vw" className="max-w-none max-sm:!w-[170%]" />
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </Opening>

        <section id="try" className={clsx(blue, "scroll-mt-16 text-white")}>
          <div className="bg-[#0b1b52]/80">
            <div className={clsx(wrap, "py-20 lg:py-28")}>
              <div className="mb-12 grid gap-5 lg:grid-cols-2 lg:items-end lg:gap-16">
                <Heading>{t("home.ttTitle")}</Heading>
                <div>
                  <p className="text-lg leading-relaxed text-blue-50">{t("home.ttText")}</p>
                  <p className="mt-2 text-sm text-blue-200">{t("home.ttNote")}</p>
                </div>
              </div>
              <Timetable sound={sound} />
            </div>
          </div>
        </section>

        <section id="report" className="scroll-mt-16 overflow-hidden bg-sidebar text-white">
          <div className={clsx(wrap, "grid gap-12 pt-20 lg:grid-cols-[1fr_1.15fr] lg:gap-20 lg:pt-28")}>
            <div className="lg:pb-28">
              <Heading>{t("home.reportTitle")}</Heading>
              <p className="mt-5 text-lg leading-relaxed text-blue-100/90">{t("home.reportText")}</p>
              <ul className="mt-8 border-t border-white/15">
                {["report1", "report2", "report3"].map((key) => <li key={key} className="border-b border-white/15 py-4">{t(`home.${key}`)}</li>)}
              </ul>
            </div>
            <div className="max-h-[560px] self-end overflow-hidden rounded-t-lg bg-white shadow-2xl shadow-black/60 lg:max-h-[640px]">
              <Shot src={shots.report} alt={t("home.shotReport")} sizes="(min-width: 1024px) 590px, 100vw" />
            </div>
          </div>
        </section>

        <section id="features" className={clsx(wrap, space)}>
          <Heading className="max-w-2xl">{t("home.featuresTitle")}</Heading>
          <dl className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="border-t border-slate-300 pt-5">
                <dt className="text-lg font-semibold">{t(`home.f${n}`)}</dt>
                <dd className="mt-1.5 leading-relaxed text-muted">{t(`home.f${n}Text`)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="faq" className={clsx("border-t border-line bg-bg", space)}>
          <div className={clsx(wrap, "grid gap-8 lg:grid-cols-[1fr_1.9fr] lg:gap-16")}>
            <Heading>{t("home.faqTitle")}</Heading>
            <div className="border-t border-slate-300">
              {[1, 2, 3, 4].map((n) => (
                <details key={n} className="group border-b border-slate-300" open={n === 1}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-medium hover:text-primary [&::-webkit-details-marker]:hidden">
                    {t(`home.q${n}`)}<Plus className="size-5 shrink-0 text-muted transition-transform group-open:rotate-45 motion-reduce:transition-none" aria-hidden />
                  </summary>
                  <p className="max-w-2xl pb-6 leading-relaxed text-muted">{t(`home.a${n}`)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className={clsx(blue, "text-white")}>
          <div className={clsx(wrap, "flex flex-col gap-8 py-16 lg:flex-row lg:items-center lg:justify-between lg:py-20")}>
            <div>
              <Heading>{t("home.ctaTitle")}</Heading>
              <p className="mt-2 text-lg">{t("home.ctaText")}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <LinkButton href="/register" className="h-12 !border-white px-6 text-base text-primary">{t("home.start")}<ArrowRight className="size-4" aria-hidden /></LinkButton>
              <a href={LINE} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center gap-2 rounded-md bg-sidebar px-6 font-medium hover:bg-slate-800">
                <MessageCircle className="size-5" aria-hidden />LINE @890asoie
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-sidebar text-sm text-slate-300">
        <div className={clsx(wrap, "grid grid-cols-2 gap-10 py-14 lg:grid-cols-[2fr_1fr_1fr_1fr]")}>
          <div className="col-span-2 lg:col-span-1"><Brand dark /></div>
          <div>
            <h2 className="font-semibold text-white">{t("home.explore")}</h2>
            <ul className="mt-3 space-y-2.5">{NAV.map(([href, key]) => <li key={key}><a href={href} className="hover:text-white">{t(`home.${key}`)}</a></li>)}</ul>
          </div>
          <div>
            <h2 className="font-semibold text-white">{t("home.account")}</h2>
            <ul className="mt-3 space-y-2.5">
              <li><a href="/login" className="hover:text-white">{t("auth.signIn")}</a></li>
              <li><a href="/register" className="hover:text-white">{t("home.start")}</a></li>
            </ul>
          </div>
          <div>
            <h2 className="font-semibold text-white">{t("home.contact")}</h2>
            <a href={LINE} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block hover:text-white">LINE @890asoie</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
