"use client";

import clsx from "clsx";
import { ChevronDown, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/data";
import { Input } from "@/components/ui/form";
import { Empty } from "@/components/ui/misc";
import { query } from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Log } from "./jobs";
import { Dot, Panel, Tabs } from "./parts";
import { reasonKey } from "./reasons";
import { OUTCOMES, type Outcome, type Usage } from "./types";

const TONES = { success: "green", failed: "red", unsure: "amber", waiting: "blue", cancelled: "grey" } as const;

const shift = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

function Row({ job }: { job: Usage["items"][number] }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const why = job.outcome === "success" || job.outcome === "cancelled" ? null : reasonKey(job.message);
  return (
    <li className="border-t border-line">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1.5 px-5 py-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.6fr)_8rem]">
        <div className="min-w-0">
          <p className="truncate font-medium">{job.websiteName}</p>
          <p className="truncate text-xs text-muted">{job.propertyCode} · {job.propertyTitle}</p>
          <p className="text-xs text-muted">{formatDate(job.usedAt, lang)}</p>
        </div>
        <div className="order-3 col-span-2 min-w-0 lg:order-none lg:col-span-1">
          <Dot tone={TONES[job.outcome]}>{t(job.outcome === "waiting" ? `status.${job.status}` : `adm.outcome_${job.outcome}`)}</Dot>
          {job.awaitsApproval && <p className="mt-0.5">{t("job.awaitsApproval")}</p>}
          {why && <p className={clsx("mt-0.5", job.outcome === "failed" && "text-error")}>{t(why)}</p>}
          {job.outcome !== "success" && <p className="mt-0.5 text-xs text-muted [overflow-wrap:anywhere]">{job.message}</p>}
        </div>
        <div className="flex justify-end gap-1">
          {job.publishedUrl && <a href={job.publishedUrl} target="_blank" rel="noreferrer noopener" aria-label={t("published.open")} title={t("published.open")} className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-slate-100"><ExternalLink className="size-4" aria-hidden /></a>}
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>{t("adm.log")}<ChevronDown className={clsx("size-3.5", open && "rotate-180")} aria-hidden /></Button>
        </div>
      </div>
      {open && <Log id={job.id} />}
    </li>
  );
}

/** What this customer posted on one day, on how many websites, and why the rest failed. */
export function UsagePanel({ customer, today }: { customer: string; today: string }) {
  const { t, lang } = useI18n();
  const [date, setDate] = useState(today);
  const [only, setOnly] = useState<Outcome | "">("");
  const go = (next: string) => { if (next) { setDate(next); setOnly(""); } };
  return (
    <Panel title={t("adm.usage")} hint={t("adm.usageHint")}>
      <div className="flex flex-wrap items-center gap-2 px-5 pb-4">
        <Button size="sm" aria-label={t("adm.usageBefore")} onClick={() => go(shift(date, -1))}><ChevronLeft className="size-4" aria-hidden /></Button>
        <div className="w-40"><Input type="date" aria-label={t("adm.usageDate")} min="2020-01-01" max="2100-01-01" value={date} onChange={(e) => go(e.target.value)} /></div>
        <Button size="sm" aria-label={t("adm.usageAfter")} onClick={() => go(shift(date, 1))}><ChevronRight className="size-4" aria-hidden /></Button>
        {date !== today && <Button size="sm" variant="ghost" onClick={() => go(today)}>{t("adm.usageToday")}</Button>}
      </div>
      <Loader<Usage> path={`/admin/customers/${customer}/usage${query({ date })}`}>
        {(u) => {
          if (!u.total) return <Empty title={t("adm.usageNone")} />;
          const shown = u.items.filter((j) => !only || j.outcome === only);
          const figures = [
            { label: t("adm.usagePosts"), value: u.total, note: t("adm.usageProperties", { count: formatNumber(u.properties, lang) }) },
            { label: t("adm.usageSites"), value: u.websites },
            { label: t("adm.outcome_success"), value: u.counts.success, tone: "text-green-700" },
            { label: t("adm.outcome_failed"), value: u.counts.failed, tone: u.counts.failed ? "text-error" : undefined },
          ];
          return (
            <>
              <dl className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-4">
                {figures.map((f) => (
                  <div key={f.label} className="bg-surface px-5 py-3">
                    <dt className="text-muted">{f.label}</dt>
                    <dd className={clsx("mt-1 text-2xl font-semibold", f.tone ?? "text-[#14264a]")}>{formatNumber(f.value, lang)}</dd>
                    {f.note && <dd className="text-xs text-muted">{f.note}</dd>}
                  </div>
                ))}
              </dl>
              <div className="border-t border-line px-5 py-3">
                <Tabs label={t("common.status")} value={only} onChange={setOnly} options={[{ value: "" as const, label: t("adm.all"), count: u.total }, ...OUTCOMES.filter((o) => u.counts[o] || o === only).map((o) => ({ value: o, label: t(`adm.outcome_${o}`), count: u.counts[o] }))]} />
              </div>
              {shown.length ? <ul className="max-h-[32rem] overflow-y-auto">{shown.map((j) => <Row key={j.id} job={j} />)}</ul> : <Empty title={t("adm.noJobs")} />}
            </>
          );
        }}
      </Loader>
    </Panel>
  );
}
