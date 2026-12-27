"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, Empty, table } from "@/components/ui/misc";
import { formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { OverviewData } from "./types";

export function RevenueChart({ data }: { data: OverviewData["revenue"] }) {
  const { t, lang } = useI18n();
  const [asTable, setAsTable] = useState(false);
  const month = (key: string, long = false) =>
    new Intl.DateTimeFormat(lang === "th" ? "th-TH" : "en-GB", { month: long ? "long" : "short", ...(long && { year: "numeric" }), timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));
  const short = (value: number) => (value >= 10_000 ? `${value / 1000}K` : value.toLocaleString("en"));
  const empty = data.every((d) => !d.amountThb);
  return (
    <Card title={t("adm.revenueChart")} actions={!empty && <Button size="sm" onClick={() => setAsTable((v) => !v)}>{t(asTable ? "chart.showChart" : "chart.showTable")}</Button>}>
      {empty ? <Empty title={t("adm.noRevenue")} /> : asTable ? (
        <div className="max-h-64 overflow-auto">
          <table className={table.table}>
            <thead><tr><th className={table.th}>{t("adm.month")}</th><th className={`${table.th} text-right`}>{t("adm.revenue")}</th></tr></thead>
            <tbody>{data.map((d) => <tr key={d.month}><td className={table.td}>{month(d.month, true)}</td><td className={`${table.td} text-right tabular-nums`}>{formatPrice(d.amountThb, lang)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div className="h-64 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ left: -12, right: 4, top: 8 }}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="month" tickFormatter={(key: string) => month(key)} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} />
              <YAxis allowDecimals={false} tickFormatter={short} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: "#f1f5f9" }} labelFormatter={(key) => month(String(key), true)} formatter={(value) => [formatPrice(Number(value), lang), t("adm.revenue")]} itemStyle={{ color: "#0f172a" }} />
              <Bar dataKey="amountThb" fill="#2563eb" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
