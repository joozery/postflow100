"use client";

import clsx from "clsx";
import { Building2, CalendarClock, FileText, RefreshCw, Send, UserRound } from "lucide-react";
import Link from "next/link";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Packages } from "./packages";

/** Every package has the same features; only the length and the price differ. */
export function PackageList({ options, limits }: Packages) {
  const { t, lang } = useI18n();
  // Zero months is the admin's own trial, not something on offer.
  const offered = options.filter((o) => o.months > 0).sort((a, b) => a.months - b.months);
  const each = (o: { months: number; priceThb: number }) => o.priceThb / o.months;
  const monthly = offered.find((o) => o.months === 1);
  const best = offered.length > 1 ? offered.reduce((a, b) => (each(b) < each(a) ? b : a)) : undefined;
  const baht = (n: number) => `฿${formatNumber(Math.round(n), lang)}`;
  const upTo = (key: string, n: number) => t(n < 0 ? `${key}Any` : key, { count: formatNumber(n, lang) });
  const included = [
    [Building2, upTo("home.pkProperties", limits.properties)], [Send, upTo("home.pkPosts", limits.monthlyJobs)],
    [CalendarClock, t("billing.feature.publish")], [RefreshCw, t("billing.feature.bump")],
    [FileText, t("home.pkReport")], [UserRound, upTo("home.pkMembers", limits.members)],
  ] as const;
  return (
    <div className="mt-10 overflow-hidden rounded-2xl border border-slate-300 shadow-[0_30px_70px_-45px_#0f1f3d] lg:mt-12">
      {/* The one-pixel gaps over grey are the lines between packages, however many there are. */}
      <ul className="flex flex-wrap gap-px bg-slate-300">
        {offered.map((o) => {
          const top = o === best;
          const saved = monthly ? monthly.priceThb * o.months - o.priceThb : 0;
          const rows = [
            [t("home.pkUse"), t("home.pkDays", { count: o.days })],
            [t("home.pkAverage"), baht(each(o))],
            [t("home.pkVersus"), saved > 0 ? t("home.pkSaved", { amount: baht(saved) }) : t(o === monthly ? "home.pkRegular" : "home.pkSame")],
          ];
          return (
            <li key={o.months} className={clsx("flex min-w-0 flex-[1_1_18rem] flex-col p-6 sm:p-8", top ? "bg-[#eaf1fa] shadow-[inset_0_4px_#2a5fb8]" : "bg-white")}>
              <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold">{t("billing.months", { months: o.months })}</h3>
                {top && <span className="rounded-md bg-[#0f1f3d] px-2.5 py-1 text-sm font-semibold text-white">{t("home.pkBest")}</span>}
              </div>
              <p className="mt-4 flex items-baseline gap-2">
                <span className="font-display text-5xl font-semibold tabular-nums">{formatNumber(o.priceThb, lang)}</span>
                <span className="text-lg text-slate-600">{t("home.pkBaht")}</span>
              </p>
              <dl className={clsx("mt-6 divide-y border-y", top ? "divide-[#c3d5ea] border-[#c3d5ea]" : "divide-slate-200 border-slate-200")}>
                {rows.map(([label, value], i) => (
                  <div key={label} className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="text-slate-600">{label}</dt>
                    <dd className={clsx("text-right font-semibold tabular-nums", i === 2 && saved > 0 && "text-[#2a5fb8]")}>{value}</dd>
                  </div>
                ))}
              </dl>
              <Link href="/register" className={clsx("mt-7 inline-flex h-12 items-center justify-center rounded-lg font-semibold transition-colors", top ? "bg-[#2a5fb8] text-white hover:bg-[#214d97]" : "border border-slate-400 hover:border-[#2a5fb8] hover:text-[#2a5fb8]")}>{t("home.start")}</Link>
            </li>
          );
        })}
      </ul>
      <div className="grid gap-6 border-t border-slate-300 bg-white p-6 sm:p-8 lg:grid-cols-[14rem_1fr] lg:gap-10">
        <h3 className="text-lg font-semibold">{t("home.pkIncluded")}</h3>
        <ul className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
          {included.map(([Icon, text]) => <li key={text} className="flex gap-3"><Icon className="mt-0.5 size-5 shrink-0 text-[#2a5fb8]" aria-hidden />{text}</li>)}
        </ul>
      </div>
    </div>
  );
}
