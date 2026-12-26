"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, Empty, table } from "@/components/ui/misc";
import { useI18n } from "@/lib/i18n";
import type { DailyCount } from "@/types";

/** Success and failure are states, so they use the status colours, with a legend and a table view. */
export function ActivityChart({ data }: { data: DailyCount[] }) {
  const { t } = useI18n();
  const [asTable, setAsTable] = useState(false);
  const empty = data.every((d) => !d.success && !d.failed);
  return (
    <Card
      title={t("dashboard.chart", { days: data.length })}
      actions={!empty && <Button size="sm" onClick={() => setAsTable((v) => !v)}>{t(asTable ? "chart.showChart" : "chart.showTable")}</Button>}
    >
      {empty ? <Empty /> : asTable ? (
        <div className="max-h-64 overflow-auto">
          <table className={table.table}>
            <thead><tr><th className={table.th}>{t("chart.date")}</th><th className={table.th}>{t("status.success")}</th><th className={table.th}>{t("status.failed")}</th></tr></thead>
            <tbody>
              {data.map((d) => <tr key={d.date}><td className={table.td}>{d.date}</td><td className={table.td}>{d.success}</td><td className={table.td}>{d.failed}</td></tr>)}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="h-64 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ left: -24, right: 4, top: 4 }}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="date" tickFormatter={(d: string) => `${d.slice(8)}/${d.slice(5, 7)}`} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: "#f1f5f9" }} />
              <Legend iconSize={10} formatter={(value: string) => <span className="text-xs text-slate-700">{value}</span>} />
              <Bar dataKey="success" name={t("status.success")} stackId="a" fill="#16a34a" stroke="#fff" strokeWidth={1} maxBarSize={24} isAnimationActive={false} />
              <Bar dataKey="failed" name={t("status.failed")} stackId="a" fill="#dc2626" stroke="#fff" strokeWidth={1} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
