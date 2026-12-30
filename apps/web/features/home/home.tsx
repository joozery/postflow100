"use client";

import clsx from "clsx";
import { ArrowRight, ArrowUp, BellRing, CalendarClock, Check, FileSpreadsheet, Images, LockKeyhole, MessageCircle, Plus, ShieldCheck } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import * as m from "motion/react-m";
import { useState } from "react";
import { Brand } from "@/components/brand";
import { LinkButton } from "@/components/ui/button";
import { LINE_ID, LINE_URL } from "@/lib/line";
import lineQr from "@/lib/line-qr.svg";
import { useI18n } from "@/lib/i18n";
import bangkok from "./bangkok.jpg";
import { FloatingSocial } from "./floating-social";
import { HeroDemo } from "./hero-demo";
import propertyEn from "./shots/property-en.webp";
import propertyTh from "./shots/property-th.webp";
import queueEn from "./shots/queue-en.webp";
import queueTh from "./shots/queue-th.webp";
import reportEn from "./shots/report-en.webp";
import reportTh from "./shots/report-th.webp";
import sitesEn from "./shots/sites-en.webp";
import sitesTh from "./shots/sites-th.webp";
import { FacebookSlides } from "./facebook-slides";
import { PackageList } from "./package-list";
import type { Packages } from "./packages";
import { MotionRoot, Reveal } from "./reveal";
import { Shortlist } from "./shortlist";
import { HOME_SITES } from "./sites";
import { SitesBoard } from "./sites-board";
import { Timetable } from "./timetable";

/** Screens of the real app, filled with sample data. */
const SHOTS = {
  th: { steps: [propertyTh, sitesTh, queueTh], report: reportTh },
  en: { steps: [propertyEn, sitesEn, queueEn], report: reportEn },
};
const NAV = [["#sites", "navSites"], ["#how", "navHow"], ["#facebook", "navFacebook"], ["#try", "navTry"], ["#report", "navReport"], ["#packages", "navPackages"], ["#faq", "navFaq"]] as const;
const FEATURES = [ShieldCheck, Images, CalendarClock, FileSpreadsheet, LockKeyhole, BellRing];

// The colours of the logo, calmed down: navy #0f1f3d, blue #2a5fb8, sky #b9d9f0.
const wrap = "mx-auto w-full max-w-[1200px] px-5 sm:px-8";
const space = "scroll-mt-16 py-16 lg:py-24";
const big = "inline-flex h-13 items-center justify-center gap-2 rounded-lg px-6 text-base font-semibold whitespace-nowrap transition-colors";
const onBlue = clsx(big, "bg-white text-[#0f1f3d] hover:bg-[#dfe9f5]");
const onBlueQuiet = clsx(big, "border border-white/60 text-white hover:bg-white/15");

const footLink = "inline-block py-1.5 underline-offset-4 hover:text-white hover:underline";

/** Thai has spaces between phrases, not words, so a heading should only break at its spaces. */
const phrases = (text: string) => (/[฀-๿]/.test(text) ? text.split(" ").map((part, i) => <span key={i}>{i > 0 && " "}<span className="inline-block">{part}</span></span>) : text);

const Heading = ({ children, className }: { children: string; className?: string }) => (
  <h2 className={clsx("font-display text-[1.9rem] leading-[1.35] font-semibold text-balance lg:text-[2.75rem] lg:leading-[1.25]", className)}>{phrases(children)}</h2>
);

function Shot({ src, alt, sizes, className }: { src: StaticImageData; alt: string; sizes: string; className?: string }) {
  return <Image src={src} alt={alt} sizes={sizes} quality={90} className={clsx("h-auto w-full", className)} />;
}

/** The three steps share one large screen; choosing a step changes it. */
function Steps({ shots }: { shots: StaticImageData[] }) {
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  return (
    <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-[1fr_2fr] lg:gap-12">
      <ol className="border-t border-slate-300">
        {shots.map((_, i) => (
          <li key={i} className="border-b border-slate-300">
            <button type="button" aria-pressed={step === i} onClick={() => setStep(i)} className="group flex w-full gap-4 py-5 text-left lg:py-6">
              <span className={clsx("font-display grid size-10 shrink-0 place-items-center rounded-full text-lg font-semibold transition-colors", step === i ? "bg-[#2a5fb8] text-white" : "bg-[#dfe9f5] group-hover:bg-[#c5d8ee]")}>{i + 1}</span>
              <span>
                <span className="block pt-1 text-xl font-semibold">{t(`home.step${i + 1}`)}</span>
                <span className="mt-1.5 block leading-[1.75] text-slate-600">{t(`home.step${i + 1}Text`)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <div>
        <div className="overflow-hidden rounded-2xl bg-[#2a5fb8] pt-6 pl-6 sm:pt-10 sm:pl-10">
          <div className="aspect-[1.25] overflow-hidden rounded-tl-xl bg-white sm:aspect-[1.6]">
            {/* On a phone the left part is shown large enough to read. */}
            <m.div key={step} initial={{ opacity: 0, x: 32 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45, ease: "easeOut" }}>
              <Shot src={shots[step]} alt={t(`home.step${step + 1}`)} sizes="(min-width: 1024px) 760px, 160vw" className="max-w-none max-sm:!w-[170%]" />
            </m.div>
          </div>
        </div>
        <p className="mt-3 text-sm text-muted">{t("home.sample")}</p>
      </div>
    </div>
  );
}

export function Home({ packages }: { packages: Packages }) {
  const { t, lang, setLang } = useI18n();
  const shots = SHOTS[lang];
  return (
    <MotionRoot><div className="overflow-x-clip bg-white text-base text-[#0f1f3d]">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-2 px-5 sm:gap-3 sm:px-8">
          <div className="w-28 shrink-0 sm:w-32"><Brand /></div>
          <nav aria-label="main" className="mx-auto hidden gap-6 text-sm font-medium whitespace-nowrap xl:flex">
            {NAV.map(([href, key]) => <a key={key} href={href} className="py-3 hover:text-[#2a5fb8]">{t(`home.${key}`)}</a>)}
          </nav>
          <button type="button" className="ml-auto h-11 px-3 text-sm font-semibold xl:ml-0" onClick={() => setLang(lang === "th" ? "en" : "th")}>{lang === "th" ? "EN" : "ไทย"}</button>
          <LinkButton href="/login" variant="ghost" className="h-11 text-sm">{t("auth.signIn")}</LinkButton>
          <span className="hidden sm:block"><LinkButton href="/register" variant="primary" className="h-10 !bg-[#2a5fb8] hover:!bg-[#214d97] px-4 text-sm">{t("home.start")}</LinkButton></span>
        </div>
      </header>

      <main>
        <section className="relative isolate overflow-hidden bg-[#1d4785] text-white">
          {/* Blue covers the words and clears completely on the right; on a phone it covers everything evenly. */}
          <Image src={bangkok} alt="" preload sizes="100vw" className="absolute inset-0 -z-20 size-full object-cover object-[50%_60%]" />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#12305ee6,#1f4b8acc)] lg:bg-[linear-gradient(95deg,#12305ef5_15%,#1c4682d9_48%,#1c468299_64%,#1c468200_82%)]" aria-hidden />
          <div className={clsx(wrap, "grid grid-cols-[minmax(0,1fr)] items-center gap-10 pt-12 pb-8 lg:grid-cols-[1fr_1.1fr] lg:gap-12 lg:pt-16 lg:pb-10")}>
            <div>
              <h1 className="hero-rise font-display text-[min(2.75rem,8.6vw)] leading-[1.25] font-semibold sm:text-6xl sm:leading-[1.2] lg:text-[3.25rem] xl:text-[3.75rem]">
                <span className="block">{t("home.title1")}</span>
                <span className="block whitespace-nowrap">{t("home.title2")}</span>
              </h1>
              <p className="hero-rise mt-5 max-w-lg text-lg [animation-delay:90ms] leading-[1.75]">{t("home.lead")}</p>
              <div className="hero-rise mt-8 flex flex-wrap gap-3 [animation-delay:180ms]">
                <Link href="/register" className={onBlue}>{t("home.start")}<ArrowRight className="size-4" aria-hidden /></Link>
                <a href="#how" className={onBlueQuiet}>{t("home.seeHow")}</a>
              </div>
            </div>
            <div className="hero-rise min-w-0 [animation-delay:240ms]"><HeroDemo /></div>
          </div>
        </section>

        <section id="sites" className={clsx(wrap, space, "grid items-center gap-12 lg:grid-cols-[1fr_1.35fr] lg:gap-16")}>
          <div>
            <Heading>{t("home.sitesTitle")}</Heading>
            <p className="mt-4 text-lg leading-[1.75] text-slate-600">{t("home.sitesText")}</p>
            <dl className="mt-8 overflow-hidden rounded-2xl border border-slate-300">
              {[["stSelf", HOME_SITES.length], ["stUs", 1]].map(([key, times]) => (
                <div key={key} className={clsx("flex items-center justify-between gap-4 p-5", key === "stUs" && "bg-[#dfe9f5]")}>
                  <dt><span className="block font-semibold">{t(`home.${key}`)}</span><span className="mt-0.5 block text-slate-600">{t(`home.${key}Text`)}</span></dt>
                  <dd className="shrink-0 text-right"><span className={clsx("font-display text-4xl font-semibold tabular-nums", key === "stUs" && "text-[#2a5fb8]")}>{times}</span> {t("home.stTimes")}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 flex gap-3"><Check className="mt-0.5 size-5 shrink-0 text-[#2a5fb8]" strokeWidth={3} aria-hidden />{t("home.stLinks")}</p>
          </div>
          <Reveal className="min-w-0"><SitesBoard /></Reveal>
        </section>

        <section id="shortlist" className={clsx("bg-[linear-gradient(#ffffff,#d3e4f4)]", space, "lg:pt-8")}>
          <div className={wrap}>
            {/* Not built yet: take the label off only when the system can really do this. */}
            <p className="mb-4 w-fit rounded-md bg-[#0f1f3d] px-3 py-1 text-sm font-semibold text-white">{t("home.slSoon")}</p>
            <Heading>{t("home.slHead")}</Heading>
            <p className="mt-4 mb-10 max-w-3xl text-lg leading-[1.75] text-slate-600">{t("home.slText")}</p>
            <Reveal><Shortlist /></Reveal>
          </div>
        </section>

        <section id="how" className={clsx("bg-[#f1f5fa]", space)}>
          <div className={wrap}>
            <Heading>{t("home.howTitle")}</Heading>
            <p className="mt-4 max-w-2xl text-lg leading-[1.75] text-slate-600">{t("home.howText")}</p>
            <Reveal><Steps shots={shots.steps} /></Reveal>
          </div>
        </section>

        <section id="facebook" className={clsx(wrap, space)}>
          <Heading>{t("home.fbTitle")}</Heading>
          <p className="mt-4 max-w-3xl text-lg leading-[1.75] text-slate-600">{t("home.fbText")}</p>
          <ol className="mt-10 mb-12 grid gap-6 lg:grid-cols-3 lg:gap-10">
            {[1, 2, 3].map((n) => (
              <Reveal as="li" key={n} order={n - 1} className="flex gap-4">
                <span className="font-display grid size-10 shrink-0 place-items-center rounded-full bg-[#dfe9f5] text-lg font-semibold">{n}</span>
                <div>
                  <h3 className="pt-1 text-lg font-semibold">{t(`home.fb${n}`)}</h3>
                  <p className="mt-1 leading-[1.75] text-slate-600">{t(`home.fb${n}Text`)}</p>
                </div>
              </Reveal>
            ))}
          </ol>
          <Reveal><FacebookSlides /></Reveal>
        </section>

        <section id="try" className={clsx("bg-[linear-gradient(#ffffff,#dfe9f5)]", space)}>
          <div className={wrap}>
            <Heading>{t("home.ttTitle")}</Heading>
            <p className="mt-4 max-w-2xl text-lg leading-[1.75] text-slate-600">{t("home.ttText")}</p>
            <Reveal className="mt-10"><Timetable /></Reveal>
            <p className="mt-4 text-sm text-slate-600">{t("home.ttNote")}</p>
          </div>
        </section>

        <section id="report" className="scroll-mt-16 overflow-hidden bg-[#b9d9f0]">
          <div className={clsx(wrap, "grid gap-12 pt-16 lg:grid-cols-[1fr_1.1fr] lg:gap-20 lg:pt-24")}>
            <div className="lg:self-center lg:pb-24">
              <Heading>{t("home.reportTitle")}</Heading>
              <p className="mt-4 text-lg leading-[1.75]">{t("home.reportText")}</p>
              <ul className="mt-7 space-y-3.5 font-medium">
                {["report1", "report2", "report3"].map((key) => <li key={key} className="flex gap-3"><Check className="mt-0.5 size-5 shrink-0" strokeWidth={3} aria-hidden />{t(`home.${key}`)}</li>)}
              </ul>
            </div>
            <Reveal from={90} className="max-h-[420px] overflow-hidden rounded-t-xl bg-white shadow-[0_0_60px_#0f1f3d40] lg:max-h-[540px]">
              <Shot src={shots.report} alt={t("home.shotReport")} sizes="(min-width: 1024px) 580px, 90vw" />
            </Reveal>
          </div>
        </section>

        <section id="features" className={clsx(wrap, space)}>
          <Heading>{t("home.featuresTitle")}</Heading>
          <dl className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((Icon, i) => (
              <Reveal key={i} order={i % 3}>
                <dt className="text-xl font-semibold"><Icon className="mb-4 size-9 text-[#2a5fb8]" strokeWidth={1.75} aria-hidden />{t(`home.f${i + 1}`)}</dt>
                <dd className="mt-1.5 leading-[1.75] text-slate-600">{t(`home.f${i + 1}Text`)}</dd>
              </Reveal>
            ))}
          </dl>
        </section>

        <section id="faq" className={clsx("bg-[#f1f5fa]", space)}>
          <div className={clsx(wrap, "grid gap-8 lg:grid-cols-[1fr_1.9fr] lg:gap-16")}>
            <Heading>{t("home.faqTitle")}</Heading>
            <div className="border-t border-slate-300">
              {[1, 2, 3, 4].map((n) => (
                <details key={n} className="group border-b border-slate-300" open={n === 1}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-semibold hover:text-[#2a5fb8] [&::-webkit-details-marker]:hidden">
                    {t(`home.q${n}`)}<Plus className="size-5 shrink-0 text-[#2a5fb8] transition-transform group-open:rotate-45 motion-reduce:transition-none" aria-hidden />
                  </summary>
                  <p className="max-w-2xl pb-6 leading-[1.75] text-slate-600">{t(`home.a${n}`)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="packages" className={clsx(wrap, space)}>
          <Heading>{t("home.pkTitle")}</Heading>
          <p className="mt-4 max-w-2xl text-lg leading-[1.75] text-slate-600">{t("home.pkText")}</p>
          <Reveal><PackageList {...packages} /></Reveal>
        </section>
      </main>

      <footer className="relative isolate overflow-hidden bg-[#0f1f3d] text-blue-100">
        {/* The city from the top of the page comes back at the foot, under the links. */}
        <Image src={bangkok} alt="" sizes="100vw" className="absolute inset-x-0 bottom-0 -z-20 h-72 w-full object-cover object-[50%_72%] lg:h-80" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-72 bg-[linear-gradient(#0f1f3d,#0f1f3dcc_55%,#0f1f3d99)] lg:h-80" aria-hidden />
        <div className={clsx(wrap, "grid gap-12 pt-16 pb-20 lg:grid-cols-[1.1fr_1fr_1.25fr] lg:gap-14 lg:pt-20 lg:pb-28")}>
          <div>
            <div className="[&>span>span]:w-44"><Brand dark /></div>
            <p className="mt-5 max-w-xs leading-[1.75]">{t("home.footText")}</p>
          </div>
          <div className="grid grid-cols-2 gap-8">
            <nav aria-label={t("home.explore")}>
              <h2 className="font-semibold text-white">{t("home.explore")}</h2>
              <ul className="mt-2">{NAV.map(([href, key]) => <li key={key}><a href={href} className={footLink}>{t(`home.${key}`)}</a></li>)}</ul>
            </nav>
            <nav aria-label={t("home.account")}>
              <h2 className="font-semibold text-white">{t("home.account")}</h2>
              <ul className="mt-2">
                <li><Link href="/login" className={footLink}>{t("auth.signIn")}</Link></li>
                <li><Link href="/register" className={footLink}>{t("home.start")}</Link></li>
              </ul>
            </nav>
          </div>
          <div className="flex items-center gap-5 self-start rounded-2xl bg-white p-5 text-[#0f1f3d] sm:gap-6 sm:p-6">
            {/* A phone cannot scan its own screen, so it only gets the button. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- a small static SVG */}
            <img src={lineQr.src} alt={t("join.qr", { id: LINE_ID })} className="size-32 shrink-0 pointer-coarse:hidden" />
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">{t("home.footLine")}</h2>
              <p className="mt-1 text-sm leading-[1.7] text-slate-600"><span className="pointer-coarse:hidden">{t("home.footScan")}</span><span className="hidden pointer-coarse:inline">{t("home.footTap")}</span></p>
              <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex h-11 items-center gap-2 rounded-lg bg-green-700 px-4 font-semibold whitespace-nowrap text-white hover:bg-green-800"><MessageCircle className="size-5" aria-hidden />{t("home.footChat")}</a>
              <p className="mt-2 text-sm text-slate-600">{LINE_ID}</p>
            </div>
          </div>
        </div>
        <div className="border-t border-white/25">
          <div className={clsx(wrap, "flex flex-wrap items-center justify-between gap-x-6 py-4 text-sm text-white")}>
            <p>© 100Web</p>
            <div className="flex items-center gap-2">
              <button type="button" className="h-11 rounded-lg px-3 font-medium hover:bg-white/15" onClick={() => setLang(lang === "th" ? "en" : "th")}>{lang === "th" ? "English" : "ภาษาไทย"}</button>
              <a href="#top" className="inline-flex h-11 items-center gap-2 rounded-lg px-3 font-medium hover:bg-white/15">{t("home.footTop")}<ArrowUp className="size-4" aria-hidden /></a>
            </div>
          </div>
        </div>
      </footer>
      <FloatingSocial />
    </div></MotionRoot>
  );
}
