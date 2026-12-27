"use client";

import clsx from "clsx";
import { ChevronRight, CircleAlert, CircleCheck, Clock, KeyRound, ReceiptText, Unplug } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { Loader } from "@/components/ui/data";
import { Skeleton } from "@/components/ui/misc";
import { formatDate, formatNumber, formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { CustomerCell, Figures, Heading, Panel, StateDot, Table } from "./parts";
import type { OverviewData } from "./types";

const loading = () => <Panel><Skeleton rows={8} /></Panel>;
const RevenueChart = dynamic(() => import("./charts").then((m) => m.RevenueChart), { ssr: false, loading });
const PublishingChart = dynamic(() => import("./charts").then((m) => m.PublishingChart), { ssr: false, loading });

const TODO = [
  ["payments", "/admin/payments", ReceiptText], ["expiring", "/admin/customers?state=expiring", Clock], ["failedJobs", "/admin/jobs?group=failed", CircleAlert],
  ["verification", "/admin/jobs?group=attention", KeyRound], ["accounts", "/admin/websites", Unplug],
] as const;

export function Overview() {
  const { t, lang } = useI18n();
  const [today] = useState(() => new Date());
  return (
    <>
      <Heading title={t("adm.nav_overview")} hint={new Intl.DateTimeFormat(lang === "th" ? "th-TH" : "en-GB", { dateStyle: "full", timeZone: "Asia/Bangkok" }).format(today)} />
      <Loader<OverviewData> path="/admin/overview">
        {({ attention, kpis, revenue, daily, latest }) => (
          <div className="space-y-5">
            <Figures items={[
              { label: t("adm.kpi_revenue"), value: formatPrice(kpis.revenue, lang), note: t("adm.revenueBefore", { amount: formatPrice(kpis.revenueBefore, lang) }) },
              { label: t("adm.kpi_paying"), value: formatNumber(kpis.paying, lang), note: t("adm.ofCustomers", { count: kpis.customers }) },
              { label: t("adm.kpi_newCustomers"), value: formatNumber(kpis.newCustomers, lang), note: t("adm.thisMonth") },
              { label: t("adm.kpi_listings"), value: formatNumber(kpis.listings, lang), note: t("adm.running", { count: kpis.activeJobs }) },
            ]} />
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
              <RevenueChart data={revenue} />
              <Panel title={t("adm.todo")}>
                <ul>
                  {TODO.map(([key, href, Icon]) => {
                    const count = attention[key];
                    return (
                      <li key={key} className="border-t border-line">
                        <Link href={href} className="flex h-14 items-center gap-3 px-5 hover:bg-slate-50">
                          <Icon className={clsx("size-[18px] shrink-0", count ? "text-amber-600" : "text-slate-400")} strokeWidth={1.75} aria-hidden />
                          <span className={clsx("flex-1", !count && "text-muted")}>{t(`adm.todo_${key}`)}</span>
                          {count ? <span className="text-lg font-semibold text-[#14264a] tabular-nums">{formatNumber(count, lang)}</span> : <><CircleCheck className="size-4 text-success" aria-hidden /><span className="sr-only">0</span></>}
                          <ChevronRight className="size-4 text-slate-400" aria-hidden />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </Panel>
              <Panel title={t("adm.latest")} actions={<Link href="/admin/customers" className="text-xs font-medium text-primary hover:underline">{t("adm.seeAll")}</Link>}>
                <Table head={[{ key: "adm.customer" }, { key: "common.status" }, { key: "adm.endsAt" }, { key: "adm.joined" }]}>
                  {latest.slice(0, 5).map((c) => (
                    <tr key={c.id}>
                      <td><CustomerCell customer={c} /></td>
                      <td><StateDot customer={c} /></td>
                      <td className="whitespace-nowrap">{formatDate(c.endsAt, lang, false)}</td>
                      <td className="whitespace-nowrap text-muted">{formatDate(c.createdAt, lang, false)}</td>
                    </tr>
                  ))}
                </Table>
              </Panel>
              <PublishingChart data={daily} />
            </div>
          </div>
        )}
      </Loader>
    </>
  );
}
