"use client";

import type { DailyCount } from "@/types";
import { useState } from "react";
import { Grid, Loader } from "@/components/ui/data";
import { Select } from "@/components/ui/select";
import { Card, Empty, PageHeader, table } from "@/components/ui/misc";
import { ActivityChart } from "@/features/dashboard/lazy-activity-chart";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

export function Analytics({ view }: { view: "publishing" | "websites" | "properties" }) {
  const { t, lang } = useI18n();
  const [days, setDays] = useState(30);
  type Row = { id: string; total: number; success: number; failed: number; code?: string; title?: string; avgMs?: number | null };
  type Data = { daily: DailyCount[]; websites: Row[]; properties: Row[] };
  const title = { publishing: "nav.reports", websites: "nav.websitePerformance", properties: "nav.propertyPerformance" }[view];
  const rate = (r: Row) => (r.success + r.failed ? `${Math.round((r.success / (r.success + r.failed)) * 100)}%` : "—");
  return (
    <>
      <PageHeader
        title={t(title)}
        actions={
          <Select aria-label={t("analytics.period")} className="w-auto" value={String(days)} onChange={(next) => setDays(Number(next))} options={[7, 30, 90].map((d) => ({ value: String(d), label: t("analytics.days", { days: d }) }))} />
        }
      />
      <Loader<Data> path={`/analytics?days=${days}`}>
        {(data) => view === "publishing" ? <ActivityChart data={data.daily} /> : (
          <Card>
            {!data[view].length ? <Empty /> : (
              <Grid head={[view === "websites" ? "job.website" : "job.property", "analytics.total", "status.success", "status.failed", "analytics.rate", ...(view === "websites" ? ["analytics.avgTime"] : [])]}>
                {data[view].map((r) => (
                  <tr key={r.id}>
                    <td className={table.td}>{view === "websites" ? r.id : `${r.code} · ${r.title}`}</td>
                    <td className={table.td}>{formatNumber(r.total, lang)}</td>
                    <td className={table.td}>{formatNumber(r.success, lang)}</td>
                    <td className={table.td}>{formatNumber(r.failed, lang)}</td>
                    <td className={table.td}>{rate(r)}</td>
                    {view === "websites" && <td className={table.td}>{r.avgMs ? `${(r.avgMs / 1000).toFixed(1)}s` : "—"}</td>}
                  </tr>
                ))}
              </Grid>
            )}
          </Card>
        )}
      </Loader>
    </>
  );
}
