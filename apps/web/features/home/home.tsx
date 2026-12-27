"use client";

import clsx from "clsx";
import { ArrowRight, Check, MessageCircle, Plus } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import { Brand } from "@/components/brand";
import { LinkButton } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { HeroModel } from "./hero-model";
import propertyEn from "./shots/property-en.webp";
import propertyTh from "./shots/property-th.webp";
import queueEn from "./shots/queue-en.webp";
import queueTh from "./shots/queue-th.webp";
import reportEn from "./shots/report-en.webp";
import reportTh from "./shots/report-th.webp";
import sitesEn from "./shots/sites-en.webp";
import sitesTh from "./shots/sites-th.webp";
import { Timetable } from "./timetable";

/** Screens of the real app, filled with sample data. */
const SHOTS = {
  th: { steps: [propertyTh, sitesTh, queueTh], report: reportTh },
  en: { steps: [propertyEn, sitesEn, queueEn], report: reportEn },
};
const LINE = `https://line.me/R/ti/p/${encodeURIComponent("@890asoie")}`;
const NAV = [["#how", "navHow"], ["#try", "navTry"], ["#report", "navReport"], ["#features", "navFeatures"], ["#faq", "navFaq"]] as const;

const wrap = "mx-auto w-full max-w-[1180px] px-5 sm:px-8";
const space = "scroll-mt-16 py-18 lg:py-24";
const pale = "bg-[#f1f6fc]";

/** Thai has spaces between phrases, not words, so a heading should only break at its spaces. */
const phrases = (text: string) => (/[฀-๿]/.test(text) ? text.split(" ").map((part, i) => <span key={i}>{i > 0 && " "}<span className="inline-block">{part}</span></span>) : text);

const Heading = ({ children, className }: { children: string; className?: string }) => (
  <h2 className={clsx("text-[1.75rem] leading-[1.4] font-semibold text-balance text-[#14264a] lg:text-[2.25rem] lg:leading-[1.35]", className)}>{phrases(children)}</h2>
);

function Shot({ src, alt, sizes, className }: { src: StaticImageData; alt: string; sizes: string; className?: string }) {
  return <Image src={src} alt={alt} sizes={sizes} quality={90} className={clsx("h-auto w-full", className)} />;
}

export function Home() {
  const { t, lang, setLang } = useI18n();
  const shots = SHOTS[lang];
  return (
    <div className="overflow-x-clip bg-surface text-base text-slate-700">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-[1180px] items-center gap-2 px-5 sm:gap-3 sm:px-8">
          <div className="w-28 shrink-0 sm:w-32"><Brand /></div>
          <nav aria-label="main" className="mx-auto hidden gap-7 text-sm font-medium text-slate-600 lg:flex">
            {NAV.map(([href, key]) => <a key={key} href={href} className="hover:text-primary">{t(`home.${key}`)}</a>)}
          </nav>
          <button type="button" className="ml-auto px-2 py-2 text-xs font-semibold lg:ml-0" onClick={() => setLang(lang === "th" ? "en" : "th")}>{lang === "th" ? "EN" : "ไทย"}</button>
          <LinkButton href="/login" variant="ghost" className="text-sm">{t("auth.signIn")}</LinkButton>
          <span className="hidden sm:block"><LinkButton href="/register" variant="primary" className="text-sm">{t("home.start")}</LinkButton></span>
        </div>
      </header>

      <main>
        <section className="bg-[linear-gradient(180deg,#eaf2fb,#f7fafd)]">
          <div className={clsx(wrap, "grid grid-cols-[minmax(0,1fr)] items-center gap-8 pt-12 pb-14 lg:min-h-[640px] lg:grid-cols-[1fr_1.2fr] lg:gap-6 lg:py-14")}>
            <div>
              <h1 className="text-[min(2.5rem,9vw)] leading-[1.3] font-bold text-[#14264a] sm:text-5xl sm:leading-[1.25] xl:text-[3.5rem]">
                <span className="block">{t("home.title1")}</span>
                <span className="block whitespace-nowrap">{t("home.title2")}</span>
              </h1>
              <p className="mt-5 max-w-lg text-lg leading-[1.8] text-slate-600">{t("home.lead")}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <LinkButton href="/register" variant="primary" className="h-12 px-6 text-base">{t("home.start")}<ArrowRight className="size-4" aria-hidden /></LinkButton>
                <a href="#how" className="inline-flex h-12 items-center rounded-md border border-slate-300 bg-surface px-6 font-medium hover:bg-slate-50">{t("home.seeHow")}</a>
              </div>
            </div>
            <div className="lg:-mr-10">
              <HeroModel label={t("home.modelAlt")}>
                <Shot src={shots.steps[2]} alt={t("home.step3")} sizes="(min-width: 1024px) 640px, 100vw" className="rounded-xl border border-line" />
              </HeroModel>
            </div>
          </div>
        </section>

        <section id="how" className={clsx(wrap, space)}>
          <div className="max-w-2xl">
            <Heading>{t("home.howTitle")}</Heading>
            <p className="mt-4 text-lg leading-[1.8] text-slate-600">{t("home.howText")}</p>
          </div>
          <ol className="mt-14 space-y-16 lg:space-y-20">
            {shots.steps.map((shot, i) => (
              <li key={i} className="grid gap-7 lg:grid-cols-[1fr_1.9fr] lg:gap-14">
                <div className="border-t-2 border-primary pt-5 lg:self-start">
                  <h3 className="text-xl leading-snug font-semibold text-[#14264a]">{i + 1}. {t(`home.step${i + 1}`)}</h3>
                  <p className="mt-3 leading-[1.8] text-slate-600">{t(`home.step${i + 1}Text`)}</p>
                </div>
                <div className={clsx(pale, "overflow-hidden rounded-xl pt-6 pl-6 sm:pt-10 sm:pl-10")}>
                  <div className="aspect-[1.75] overflow-hidden rounded-tl-lg border-t border-l border-slate-200 max-sm:aspect-[1.25]">
                    {/* On a phone the left part is shown large enough to read. */}
                    <Shot src={shot} alt={t(`home.step${i + 1}`)} sizes="(min-width: 1024px) 720px, 160vw" className="max-w-none max-sm:!w-[170%]" />
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-muted lg:text-right">{t("home.sample")}</p>
        </section>

        <section id="try" className={clsx(pale, space)}>
          <div className={wrap}>
            <div className="max-w-2xl">
              <Heading>{t("home.ttTitle")}</Heading>
              <p className="mt-4 text-lg leading-[1.8] text-slate-600">{t("home.ttText")}</p>
            </div>
            <div className="mt-10 rounded-xl border border-line bg-surface p-4 sm:p-8"><Timetable /></div>
            <p className="mt-4 text-sm text-muted">{t("home.ttNote")}</p>
          </div>
        </section>

        <section id="report" className={clsx(wrap, space, "grid items-center gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-20")}>
          <div>
            <Heading>{t("home.reportTitle")}</Heading>
            <p className="mt-4 text-lg leading-[1.8] text-slate-600">{t("home.reportText")}</p>
            <ul className="mt-7 space-y-3.5">
              {["report1", "report2", "report3"].map((key) => <li key={key} className="flex gap-3"><Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />{t(`home.${key}`)}</li>)}
            </ul>
          </div>
          <div className={clsx(pale, "overflow-hidden rounded-xl px-6 pt-8 sm:px-14 sm:pt-12")}>
            <div className="max-h-[440px] overflow-hidden rounded-t-md border border-b-0 border-slate-200 bg-white">
              <Shot src={shots.report} alt={t("home.shotReport")} sizes="(min-width: 1024px) 480px, 90vw" />
            </div>
          </div>
        </section>

        <section id="features" className={clsx(wrap, space, "border-t border-line")}>
          <Heading className="max-w-2xl">{t("home.featuresTitle")}</Heading>
          <dl className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n}>
                <dt className="text-lg font-semibold text-[#14264a]">{t(`home.f${n}`)}</dt>
                <dd className="mt-1.5 leading-[1.8] text-slate-600">{t(`home.f${n}Text`)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="faq" className={clsx(pale, space)}>
          <div className={clsx(wrap, "grid gap-8 lg:grid-cols-[1fr_1.9fr] lg:gap-16")}>
            <Heading>{t("home.faqTitle")}</Heading>
            <div className="border-t border-slate-300">
              {[1, 2, 3, 4].map((n) => (
                <details key={n} className="group border-b border-slate-300" open={n === 1}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-medium hover:text-primary [&::-webkit-details-marker]:hidden">
                    {t(`home.q${n}`)}<Plus className="size-5 shrink-0 text-muted transition-transform group-open:rotate-45 motion-reduce:transition-none" aria-hidden />
                  </summary>
                  <p className="max-w-2xl pb-6 leading-[1.8] text-slate-600">{t(`home.a${n}`)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className={"bg-surface"}>
          <div className={clsx(wrap, "flex flex-col gap-8 py-16 lg:flex-row lg:items-center lg:justify-between lg:py-20")}>
            <div>
              <Heading>{t("home.ctaTitle")}</Heading>
              <p className="mt-2 text-lg text-slate-600">{t("home.ctaText")}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <LinkButton href="/register" variant="primary" className="h-12 px-6 text-base">{t("home.start")}<ArrowRight className="size-4" aria-hidden /></LinkButton>
              <a href={LINE} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center gap-2 rounded-md border border-slate-300 px-6 font-medium hover:bg-slate-50">
                <MessageCircle className="size-5" aria-hidden />LINE @890asoie
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-bg text-sm text-slate-600">
        <div className={clsx(wrap, "grid grid-cols-2 gap-10 py-14 lg:grid-cols-[2fr_1fr_1fr_1fr]")}>
          <div className="col-span-2 lg:col-span-1"><div className="w-32"><Brand /></div></div>
          <div>
            <h2 className="font-semibold text-[#14264a]">{t("home.explore")}</h2>
            <ul className="mt-3 space-y-2.5">{NAV.map(([href, key]) => <li key={key}><a href={href} className="hover:text-primary">{t(`home.${key}`)}</a></li>)}</ul>
          </div>
          <div>
            <h2 className="font-semibold text-[#14264a]">{t("home.account")}</h2>
            <ul className="mt-3 space-y-2.5">
              <li><a href="/login" className="hover:text-primary">{t("auth.signIn")}</a></li>
              <li><a href="/register" className="hover:text-primary">{t("home.start")}</a></li>
            </ul>
          </div>
          <div>
            <h2 className="font-semibold text-[#14264a]">{t("home.contact")}</h2>
            <a href={LINE} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block hover:text-primary">LINE @890asoie</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
