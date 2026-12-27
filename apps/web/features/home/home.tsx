"use client";

import clsx from "clsx";
import { ArrowRight, MessageCircle, Plus } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import { Brand } from "@/components/brand";
import { LinkButton } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import appEn from "./shots/app-en.webp";
import appPhoneEn from "./shots/app-phone-en.webp";
import appPhoneTh from "./shots/app-phone-th.webp";
import appTh from "./shots/app-th.webp";
import propertyEn from "./shots/property-en.webp";
import propertyTh from "./shots/property-th.webp";
import queueEn from "./shots/queue-en.webp";
import queueTh from "./shots/queue-th.webp";
import reportEn from "./shots/report-en.webp";
import reportTh from "./shots/report-th.webp";
import sitesEn from "./shots/sites-en.webp";
import sitesTh from "./shots/sites-th.webp";
import { PROVEN_SITES } from "./sites";

/** Screens of the real app, filled with sample data. */
const SHOTS = {
  th: { app: appTh, phone: appPhoneTh, steps: [propertyTh, sitesTh, queueTh], report: reportTh },
  en: { app: appEn, phone: appPhoneEn, steps: [propertyEn, sitesEn, queueEn], report: reportEn },
};
const LINE = `https://line.me/R/ti/p/${encodeURIComponent("@890asoie")}`;
const NAV = [["#sites", "navSites"], ["#how", "navHow"], ["#report", "navReport"], ["#features", "navFeatures"], ["#faq", "navFaq"]] as const;

const wrap = "mx-auto w-full max-w-[1180px] px-5 sm:px-8";
const space = "scroll-mt-16 py-20 lg:py-28";
// The blues and the slant both come from the logo.
const blue = "bg-[linear-gradient(100deg,#0030c4,#0a62f5_52%,#58bfff)]";
const cta = "h-12 px-6 text-base";

/** Thai has spaces between phrases, not words, so a heading should only break at its spaces. */
const phrases = (text: string) => (/[฀-๿]/.test(text) ? text.split(" ").map((part, i) => <span key={i}>{i > 0 && " "}<span className="inline-block">{part}</span></span>) : text);

const Heading = ({ children, className }: { children: string; className?: string }) => (
  <h2 className={clsx("text-3xl leading-[1.35] font-bold text-balance lg:text-[2.5rem] lg:leading-[1.3]", className)}>{phrases(children)}</h2>
);

function Shot({ src, alt, sizes, className, eager }: { src: StaticImageData; alt: string; sizes: string; className?: string; eager?: boolean }) {
  return <Image src={src} alt={alt} sizes={sizes} quality={90} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} className={clsx("h-auto w-full", className)} />;
}

export function Home() {
  const { t, lang, setLang } = useI18n();
  const shots = SHOTS[lang];
  return (
    <div className="overflow-x-clip bg-surface text-base">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className={clsx(wrap, "flex h-16 items-center gap-2 sm:gap-3")}>
          <div className="w-28 shrink-0 sm:w-36"><Brand /></div>
          <nav aria-label="main" className="mx-auto hidden gap-7 text-sm font-medium text-slate-600 lg:flex">
            {NAV.map(([href, key]) => <a key={key} href={href} className="hover:text-primary">{t(`home.${key}`)}</a>)}
          </nav>
          <button type="button" className="ml-auto px-2 py-2 text-xs font-semibold lg:ml-0" onClick={() => setLang(lang === "th" ? "en" : "th")}>{lang === "th" ? "EN" : "ไทย"}</button>
          <LinkButton href="/login" variant="ghost" className="text-sm">{t("auth.signIn")}</LinkButton>
          <span className="hidden sm:block"><LinkButton href="/register" variant="primary" className="text-sm">{t("home.start")}</LinkButton></span>
        </div>
      </header>

      <main>
        <section className="relative">
          <div className={clsx(wrap, "grid gap-x-16 gap-y-6 pt-14 pb-12 lg:grid-cols-[1.55fr_1fr] lg:items-end lg:pt-20 lg:pb-16")}>
            <h1 className="text-[2.35rem] leading-[1.3] font-bold sm:text-6xl sm:leading-[1.25] lg:text-[4rem]">
              <span className="block">{t("home.title1")}</span>
              <span className="block text-primary">{t("home.title2")}</span>
            </h1>
            <div>
              <p className="max-w-xl text-lg leading-relaxed text-slate-600">{t("home.lead")}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <LinkButton href="/register" variant="primary" className={cta}>{t("home.start")}<ArrowRight className="size-4" aria-hidden /></LinkButton>
                <a href="#how" className="inline-flex h-12 items-center rounded-md border border-line px-6 font-medium hover:bg-slate-50">{t("home.seeHow")}</a>
              </div>
            </div>
          </div>
          <div className="relative">
            <div aria-hidden className={clsx(blue, "absolute inset-x-0 top-10 bottom-0 [clip-path:polygon(0_22%,100%_0,100%_100%,0_100%)] sm:top-16")} />
            <figure className={clsx(wrap, "relative")}>
              <div className="overflow-hidden rounded-t-xl shadow-[0_-2px_60px_-12px_rgb(2_20_80/0.55)] ring-1 ring-slate-900/10">
                <Shot eager src={shots.app} alt={t("home.shotApp")} sizes="(min-width: 1180px) 1116px, 100vw" className="hidden sm:block" />
                <Shot eager src={shots.phone} alt={t("home.shotApp")} sizes="100vw" className="sm:hidden" />
              </div>
            </figure>
          </div>
        </section>

        <section id="sites" className={clsx(wrap, space, "grid gap-10 lg:grid-cols-[1fr_1.9fr] lg:gap-16")}>
          <div>
            <h2>
              <span className="block text-7xl leading-none font-bold text-primary tabular-nums lg:text-8xl">{PROVEN_SITES.length}</span>
              <span className="mt-4 block text-2xl leading-snug font-bold">{t("home.sitesTitle")}</span>
            </h2>
            <p className="mt-3 max-w-sm leading-relaxed text-muted">{t("home.sitesText")}</p>
          </div>
          <ul className="grid content-start border-t border-line sm:grid-cols-2 sm:gap-x-10">
            {PROVEN_SITES.map((site) => <li key={site} className="border-b border-line py-3.5 font-medium">{site}</li>)}
          </ul>
        </section>

        <section id="how" className={clsx("border-t border-line bg-bg", space)}>
          <div className={clsx(wrap, "grid gap-12 lg:grid-cols-[1fr_1.9fr] lg:gap-16")}>
            <div>
              <div className="lg:sticky lg:top-28">
                <Heading>{t("home.howTitle")}</Heading>
                <p className="mt-5 leading-relaxed text-muted">{t("home.howText")}</p>
                <p className="mt-5 text-sm text-muted">{t("home.sample")}</p>
              </div>
            </div>
            <ol className="space-y-16 lg:space-y-20">
              {shots.steps.map((shot, i) => (
                <li key={i}>
                  <div className="flex gap-4">
                    <span className="text-2xl leading-snug font-bold text-primary tabular-nums" aria-hidden>{i + 1}</span>
                    <div>
                      <h3 className="text-2xl leading-snug font-semibold">{t(`home.step${i + 1}`)}</h3>
                      <p className="mt-2 max-w-xl leading-relaxed text-muted">{t(`home.step${i + 1}Text`)}</p>
                    </div>
                  </div>
                  <div className="mt-6 overflow-hidden rounded-xl border border-line bg-surface shadow-xl shadow-slate-300/40">
                    {/* On a phone the left part is shown large enough to read. */}
                    <Shot src={shot} alt={t(`home.step${i + 1}`)} sizes="(min-width: 1024px) 720px, 160vw" className="max-w-none max-sm:!w-[170%]" />
                  </div>
                </li>
              ))}
            </ol>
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
