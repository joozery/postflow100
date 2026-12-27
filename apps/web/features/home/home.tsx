"use client";

import clsx from "clsx";
import { Check, ChevronDown, FileText, ListChecks, MessageCircle, Send } from "lucide-react";
import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { Brand } from "@/components/brand";
import houses from "@/components/layout/houses.jpg";
import { LinkButton } from "@/components/ui/button";
import { Progress, StatusBadge } from "@/components/ui/misc";
import riverView from "@/features/auth/river-view.jpg";
import { formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { PROVEN_SITES } from "./sites";

const LINE = `https://line.me/R/ti/p/${encodeURIComponent("@890asoie")}`;
const EXAMPLE = PROVEN_SITES.slice(0, 5);
const wrap = "mx-auto w-full max-w-6xl px-5";
const navy = "bg-gradient-to-b from-[#091426] to-[#143764] text-white";

// Its background is not quite black, so the edges are faded out.
const FADE = "linear-gradient(to right, transparent, black 7% 93%, transparent), linear-gradient(transparent, black 6% 94%, transparent)";

/** One picture holds both houses on black; `screen` makes the black disappear on navy. */
function House({ waving, className }: { waving?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={clsx("block bg-no-repeat contrast-125 mix-blend-screen", className)}
      style={{ backgroundImage: `url(${houses.src})`, backgroundSize: "150% auto", backgroundPosition: waving ? "50% 89%" : "50% 9%", maskImage: FADE, maskComposite: "intersect" }}
    />
  );
}

/** The queue as it looks in the app, going from website to website. */
function ExampleQueue() {
  const { t, lang } = useI18n();
  const [step, setStep] = useState(0);
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setInterval(() => setStep((s) => (still ? EXAMPLE.length * 2 : Math.min(s + 1, EXAMPLE.length * 2))), still ? 0 : 750);
    return () => clearInterval(timer);
  }, []);
  return (
    <figure>
      <div className="overflow-hidden rounded-lg border border-line bg-surface text-sm text-text shadow-2xl shadow-black/40">
        <div className="flex items-center gap-3 p-4">
          <Image src={riverView} alt="" sizes="88px" className="h-16 w-[88px] rounded-lg object-cover" />
          <div className="min-w-0">
            <p className="font-semibold">{t("home.exampleTitle")}</p>
            <p className="text-xs text-muted">{formatPrice(6_900_000, lang)}</p>
          </div>
        </div>
        <ul>
          {EXAMPLE.map((site, i) => {
            const status = step >= i * 2 + 2 ? "success" : step === i * 2 + 1 ? "publishing" : "queued";
            return (
              <li key={site} className="border-t border-line px-4 py-2.5">
                <div className="flex h-6 items-center justify-between gap-3">
                  <span className="truncate">{site}</span><StatusBadge status={status} />
                </div>
                <div className="mt-1.5 [&_*]:transition-all [&_*]:duration-500">
                  <Progress value={status === "success" ? 100 : status === "publishing" ? 60 : 0} label={site} />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <figcaption className="mt-3 text-center text-xs text-blue-200/80">{t("home.example")}</figcaption>
    </figure>
  );
}

function ExampleReport() {
  const { t, lang } = useI18n();
  return (
    <figure className="overflow-hidden rounded-lg border border-line bg-slate-100 px-4 pt-8 sm:px-12">
      <div className="rounded-t-md bg-surface p-5 text-xs shadow-lg shadow-slate-300/60">
        <div className="flex items-center justify-between rounded-md bg-gradient-to-r from-[#091426] to-[#143764] px-4 py-3 text-white">
          <Brand dark />
          <p className="text-right font-semibold">{t("home.reportName")}</p>
        </div>
        <div className="flex items-center gap-3 py-4">
          <Image src={riverView} alt="" sizes="72px" className="h-[52px] w-[72px] rounded object-cover" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{t("home.exampleTitle")}</p>
            <p className="text-muted">{formatPrice(6_900_000, lang)}</p>
          </div>
        </div>
        <ul>
          {EXAMPLE.slice(0, 4).map((site) => (
            <li key={site} className="flex justify-between gap-3 border-t border-line py-2">
              <span>{site}</span><span className="truncate text-primary">https://{site}/…</span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="sr-only">{t("home.example")}</figcaption>
    </figure>
  );
}

const Heading = ({ children }: { children: ReactNode }) => <h2 className="text-2xl leading-snug font-semibold text-balance sm:text-3xl sm:leading-snug">{children}</h2>;

export function Home() {
  const { t, lang, setLang } = useI18n();
  const big = "h-11 px-5 text-base";
  const steps = [["step1", FileText], ["step2", Send], ["step3", ListChecks]] as const;
  return (
    <div className="bg-surface text-base">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className={clsx(wrap, "flex h-16 items-center gap-2 sm:gap-3")}>
          <div className="w-28 shrink-0 sm:w-36"><Brand /></div>
          <nav aria-label="main" className="mx-auto hidden gap-7 text-sm font-medium text-slate-600 lg:flex">
            {[["#how", "navHow"], ["#report", "navReport"], ["#sites", "navSites"], ["#faq", "navFaq"]].map(([href, key]) => (
              <a key={key} href={href} className="hover:text-primary">{t(`home.${key}`)}</a>
            ))}
          </nav>
          <button type="button" className="ml-auto px-2 py-2 text-xs font-semibold lg:ml-0" onClick={() => setLang(lang === "th" ? "en" : "th")}>{lang === "th" ? "EN" : "ไทย"}</button>
          <LinkButton href="/login" className="text-sm">{t("auth.signIn")}</LinkButton>
          <LinkButton href="/register" variant="primary" className="hidden text-sm sm:inline-flex">{t("home.start")}</LinkButton>
        </div>
      </header>

      <main>
        <section className={clsx(navy, "overflow-hidden")}>
          <div className={clsx(wrap, "grid items-center gap-x-14 gap-y-6 py-12 lg:grid-cols-[1.1fr_1fr] lg:py-14")}>
            <div>
              <h1 className="text-4xl leading-[1.3] font-bold sm:text-5xl sm:leading-[1.3]">
                <span className="block">{t("home.title1")}</span>
                <span className="block text-sky-300">{t("home.title2")}</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-blue-100">{t("home.lead")}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <LinkButton href="/register" variant="primary" className={big}>{t("home.start")}</LinkButton>
                <a href="#how" className="inline-flex h-11 items-center rounded-md border border-blue-200/40 px-5 font-medium hover:bg-white/10">{t("home.seeHow")}</a>
              </div>
            </div>
            <div className="mx-auto w-full max-w-md">
              <House className="mx-auto -mb-3 h-40 w-64" />
              <ExampleQueue />
            </div>
          </div>
        </section>

        <section id="how" className={clsx(wrap, "scroll-mt-16 py-16 lg:py-20")}>
          <Heading>{t("home.howTitle")}</Heading>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {steps.map(([key, Icon], i) => (
              <li key={key} className="border-t-2 border-primary pt-5">
                <div className="flex items-center gap-2.5">
                  <Icon className="size-5 text-primary" aria-hidden />
                  <h3 className="text-lg font-semibold">{i + 1}. {t(`home.${key}`)}</h3>
                </div>
                <p className="mt-2 leading-relaxed text-muted">{t(`home.${key}Text`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="report" className="scroll-mt-16 border-y border-line bg-bg">
          <div className={clsx(wrap, "grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-20")}>
            <div className="order-last min-w-0 lg:order-first"><ExampleReport /></div>
            <div className="min-w-0">
              <Heading>{t("home.reportTitle")}</Heading>
              <p className="mt-4 leading-relaxed text-muted">{t("home.reportText")}</p>
              <ul className="mt-6 space-y-3">
                {["report1", "report2", "report3"].map((key) => (
                  <li key={key} className="flex gap-3"><Check className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />{t(`home.${key}`)}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="sites" className={clsx(wrap, "scroll-mt-16 py-16 lg:py-20")}>
          <Heading>{t("home.sitesTitle", { count: PROVEN_SITES.length })}</Heading>
          <p className="mt-3 text-muted">{t("home.sitesText")}</p>
          <ul className="mt-8 flex flex-wrap gap-2.5">
            {PROVEN_SITES.map((site) => (
              <li key={site} className="flex items-center gap-2 rounded-md border border-line px-3.5 py-2 text-sm font-medium">
                <Check className="size-4 text-success" aria-hidden />{site}
              </li>
            ))}
          </ul>
        </section>

        <section id="faq" className="scroll-mt-16 border-t border-line bg-bg">
          <div className={clsx(wrap, "grid gap-8 py-16 lg:grid-cols-[1fr_2fr] lg:py-20")}>
            <Heading>{t("home.faqTitle")}</Heading>
            <div className="divide-y divide-line rounded-lg border border-line bg-surface">
              {[1, 2, 3, 4].map((n) => (
                <details key={n} className="group" open={n === 1}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-medium [&::-webkit-details-marker]:hidden">
                    {t(`home.q${n}`)}<ChevronDown className="size-5 shrink-0 text-muted group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="px-5 pb-5 leading-relaxed text-muted">{t(`home.a${n}`)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className={navy}>
        <div className={clsx(wrap, "flex flex-col items-center gap-6 py-12 text-center md:flex-row md:text-left")}>
          <House waving className="h-40 w-60 shrink-0" />
          <div className="flex-1">
            <h2 className="text-2xl font-semibold">{t("home.ctaTitle")}</h2>
            <p className="mt-2 text-blue-100">{t("home.ctaText")}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <LinkButton href="/register" variant="primary" className={big}>{t("home.start")}</LinkButton>
            <a href={LINE} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-md bg-green-700 px-5 font-medium hover:bg-green-600">
              <MessageCircle className="size-5" aria-hidden />LINE @890asoie
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
