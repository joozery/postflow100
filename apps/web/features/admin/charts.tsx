"use client";

import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/misc";
import { formatNumber, formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Panel, Table } from "./parts";
import type { OverviewData } from "./types";

const TICK = { fontSize: 11, fill: "#64748b" };
const TIP = { borderRadius: 8, borderColor: "#e2e8f0", fontSize: 13 };
const OK = "#2563eb";
const BAD = "#dc2626";

function Frame({ title, figure, note, empty, asTable, onTable, children }: { title: string; figure: string; note: ReactNode; empty: string | false; asTable: boolean; onTable: () => void; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <Panel className="flex flex-col" title={title} actions={!empty && <Button size="sm" variant="ghost" className="text-muted" onClick={onTable}>{t(asTable ? "chart.showChart" : "chart.showTable")}</Button>}>
      {empty ? <Empty title={empty} /> : (
        <>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5"><p className="text-2xl font-semibold text-[#14264a]">{figure}</p><div className="text-xs text-muted">{note}</div></div>
          <div className="relative mt-3 min-h-60 flex-1"><div className="absolute inset-0 overflow-auto">{children}</div></div>
        </>
      )}
    </Panel>
  );
}

export function RevenueChart({ data }: { data: OverviewData["revenue"] }) {
  const { t, lang } = useI18n();
  const [asTable, setAsTable] = useState(false);
  const month = (key: string, long = false) =>
    new Intl.DateTimeFormat(lang === "th" ? "th-TH" : "en-GB", { month: long ? "long" : "short", ...(long && { year: "numeric" }), timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));
  const total = data.reduce((sum, d) => sum + d.amountThb, 0);
  return (
    <Frame title={t("adm.revenue")} figure={formatPrice(total, lang)} note={t("adm.last12")} empty={!total && t("adm.noRevenue")} asTable={asTable} onTable={() => setAsTable((v) => !v)}>
      {asTable ? (
        <Table head={[{ key: "adm.month" }, { key: "adm.revenue", right: true }]}>
          {data.toReversed().map((d) => <tr key={d.month}><td>{month(d.month, true)}</td><td className="text-right tabular-nums">{formatPrice(d.amountThb, lang)}</td></tr>)}
        </Table>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ left: -8, right: 20, top: 8, bottom: 8 }}>
            <CartesianGrid vertical={false} stroke="#eef2f7" />
            <XAxis dataKey="month" tickFormatter={(key: string) => month(key)} tick={TICK} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} />
            <YAxis allowDecimals={false} tickFormatter={(v: number) => (v >= 10_000 ? `${v / 1000}K` : v.toLocaleString("en"))} tick={TICK} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: "#f1f5f9" }} contentStyle={TIP} itemStyle={{ color: "#0f172a" }} labelFormatter={(key) => month(String(key), true)} formatter={(value) => [formatPrice(Number(value), lang), t("adm.revenue")]} />
            <Bar dataKey="amountThb" fill={OK} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Frame>
  );
}

export function PublishingChart({ data }: { data: OverviewData["daily"] }) {
  const { t, lang } = useI18n();
  const [asTable, setAsTable] = useState(false);
  const success = data.reduce((sum, d) => sum + d.success, 0);
  const failed = data.reduce((sum, d) => sum + d.failed, 0);
  const day = (date: string) => `${Number(date.slice(8))}/${Number(date.slice(5, 7))}`;
  const key = (color: string, label: string, value: number) => <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: color }} aria-hidden />{label} {formatNumber(value, lang)}</span>;
  return (
    <Frame
      title={t("adm.publishing14")} figure={`${Math.round((success / (success + failed || 1)) * 100)}%`} empty={!(success + failed) && t("adm.noAttempts")}
      note={<span className="flex gap-3">{key(OK, t("status.success"), success)}{key(BAD, t("status.failed"), failed)}</span>} asTable={asTable} onTable={() => setAsTable((v) => !v)}
    >
      {asTable ? (
        <Table head={[{ key: "chart.date" }, { key: "status.success", right: true }, { key: "status.failed", right: true }]}>
          {data.toReversed().map((d) => <tr key={d.date}><td>{day(d.date)}</td><td className="text-right tabular-nums">{d.success}</td><td className="text-right tabular-nums">{d.failed}</td></tr>)}
        </Table>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ left: -24, right: 20, top: 8, bottom: 8 }}>
            <CartesianGrid vertical={false} stroke="#eef2f7" />
            <XAxis dataKey="date" tickFormatter={day} tick={TICK} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} minTickGap={12} />
            <YAxis allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: "#f1f5f9" }} contentStyle={TIP} itemStyle={{ color: "#0f172a" }} labelFormatter={(d) => day(String(d))} />
            <Bar dataKey="success" name={t("status.success")} stackId="a" fill={OK} stroke="#fff" strokeWidth={1} maxBarSize={18} isAnimationActive={false} />
            <Bar dataKey="failed" name={t("status.failed")} stackId="a" fill={BAD} stroke="#fff" strokeWidth={1} maxBarSize={18} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Frame>
  );
}
