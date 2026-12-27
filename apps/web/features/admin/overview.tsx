"use client";

import clsx from "clsx";
import { ArrowRight, CircleCheck, TriangleAlert } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Grid, Loader } from "@/components/ui/data";
import { Card, PageHeader, Skeleton, table } from "@/components/ui/misc";
import { ActivityChart } from "@/features/dashboard/lazy-activity-chart";
import { useGet } from "@/hooks/use-api";
import { formatDate, formatNumber, formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { CustomerLink, StateBadge } from "./parts";
import type { OverviewData } from "./types";

const RevenueChart = dynamic(() => import("./revenue-chart").then((m) => m.RevenueChart), { ssr: false, loading: () => <Card><Skeleton rows={7} /></Card> });

const TODO = [
  ["payments", "/admin/payments"], ["expiring", "/admin/customers?state=expiring"], ["verification", "/admin/jobs?group=attention"],
  ["failedJobs", "/admin/jobs?group=failed"], ["accounts", "/admin/websites"],
] as const;

function Health() {
  const { t } = useI18n();
  const { data } = useGet<{ mongodb: boolean; redis: boolean; workers: number }>("/admin/health", { refetch: 60_000 });
  const parts = data && [["db", data.mongodb], ["queue", data.redis], ["worker", data.workers > 0]] as const;
  return (
    <Card title={t("adm.health")}>
      {!parts ? <Skeleton rows={3} /> : (
        <ul className="divide-y divide-line px-4">
          {parts.map(([key, ok]) => (
            <li key={key} className="flex items-center justify-between py-3">
              {t(`adm.health_${key}`)}
              <span className={clsx("inline-flex items-center gap-1.5 text-xs font-medium", ok ? "text-green-700" : "text-red-700")}>
                {ok ? <CircleCheck className="size-4" aria-hidden /> : <TriangleAlert className="size-4" aria-hidden />}{t(ok ? "adm.ok" : "adm.down")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function Overview() {
  const { t, lang } = useI18n();
  return (
    <>
      <PageHeader title={t("adm.nav_overview")} description={t("adm.overviewHint")} />
      <Loader<OverviewData> path="/admin/overview">
        {({ attention, kpis, revenue, daily, latest }) => {
          const todo = TODO.filter(([key]) => attention[key] > 0);
          const tiles = [
            ["revenue", formatPrice(kpis.revenue, lang), t("adm.revenueBefore", { amount: formatPrice(kpis.revenueBefore, lang) })],
            ["paying", formatNumber(kpis.paying, lang), t("adm.ofCustomers", { count: kpis.customers })],
            ["newCustomers", formatNumber(kpis.newCustomers, lang), t("adm.thisMonth")],
            ["listings", formatNumber(kpis.listings, lang), t("adm.running", { count: kpis.activeJobs })],
          ];
          return (
            <div className="space-y-5">
              <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
                {tiles.map(([key, value, note]) => (
                  <div key={key} className="rounded-lg border border-line bg-surface p-4 lg:p-5">
                    <dt className="text-muted">{t(`adm.kpi_${key}`)}</dt>
                    <dd className="mt-1 text-2xl font-semibold text-[#14264a] lg:text-3xl">{value}</dd>
                    <dd className="mt-1 text-xs text-muted">{note}</dd>
                  </div>
                ))}
              </dl>

              <div className="grid items-start gap-5 xl:grid-cols-[1fr_20rem]">
                <Card title={t("adm.todo")}>
                  {todo.length ? (
                    <ul className="divide-y divide-line">
                      {todo.map(([key, href]) => (
                        <li key={key}>
                          <Link href={href} className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50">
                            <span className="min-w-8 text-right text-xl font-semibold tabular-nums">{formatNumber(attention[key], lang)}</span>
                            <span className="flex-1">{t(`adm.todo_${key}`)}</span>
                            <ArrowRight className="size-4 text-muted" aria-hidden />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="flex items-center gap-2 px-4 py-6 text-muted"><CircleCheck className="size-5 text-success" aria-hidden />{t("adm.todoNone")}</p>}
                </Card>
                <Health />
              </div>

              <div className="grid gap-5 xl:grid-cols-2">
                <RevenueChart data={revenue} />
                <ActivityChart data={daily} />
              </div>

              <Card title={t("adm.latest")} actions={<Link href="/admin/customers" className="text-xs font-medium text-primary hover:underline">{t("adm.seeAll")}</Link>}>
                <Grid head={["adm.customer", "adm.owner", "common.status", "adm.joined"]}>
                  {latest.map((c) => (
                    <tr key={c.id}>
                      <td className={`${table.td} pl-4`}><CustomerLink id={c.id} name={c.name} /></td>
                      <td className={table.td}>{c.ownerName}</td>
                      <td className={table.td}><StateBadge customer={c} /></td>
                      <td className={`${table.td} whitespace-nowrap text-muted`}>{formatDate(c.createdAt, lang, false)}</td>
                    </tr>
                  ))}
                </Grid>
              </Card>
            </div>
          );
        }}
      </Loader>
    </>
  );
}
