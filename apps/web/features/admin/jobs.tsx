"use client";

import { ChevronDown, ExternalLink, X } from "lucide-react";
import clsx from "clsx";
import { useDeferredValue, useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/data";
import { Empty, Pagination } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { useWebsites } from "@/hooks/use-api";
import { query } from "@/lib/api";
import { formatDate, formatDuration } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Page } from "@/types";
import { CustomerLink, Heading, Panel, SearchBox, StatusDot, Tabs } from "./parts";
import { JOB_GROUPS, type AdminJob } from "./types";

type Group = (typeof JOB_GROUPS)[number] | "";

export function Log({ id }: { id: string }) {
  const { t, lang } = useI18n();
  return (
    <div className="border-t border-line bg-slate-50 px-5 py-4">
      <Loader<{ items: { id: string; createdAt: string; level: string; message: string }[] }> path={`/admin/jobs/${id}/logs`}>
        {({ items }) => !items.length ? <p className="text-muted">{t("adm.noLog")}</p> : (
          <ol className="max-h-72 space-y-1 overflow-y-auto text-xs">
            {items.map((l) => (
              <li key={l.id} className="grid grid-cols-[9.5rem_1fr] gap-3"><time className="text-muted">{formatDate(l.createdAt, lang)}</time><span className={clsx("[overflow-wrap:anywhere]", l.level === "error" && "text-error")}>{l.message}</span></li>
            ))}
          </ol>
        )}
      </Loader>
    </div>
  );
}

export function Jobs({ group: first, website: firstSite, customer: firstCustomer }: { group: Group; website: string; customer: string }) {
  const { t, lang } = useI18n();
  const [group, setGroup] = useState<Group>(first);
  const [website, setWebsite] = useState(firstSite);
  const [customer, setCustomer] = useState(firstCustomer);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState("");
  const search = useDeferredValue(q.trim());
  const sites = useWebsites().data?.items.filter((w) => w.capabilities.includes("create_listing")) ?? [];
  const again = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPage(1); };
  return (
    <>
      <Heading title={t("adm.nav_jobs")} hint={t("adm.jobsHint")} />
      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <Tabs label={t("common.status")} value={group} onChange={again(setGroup)} options={[{ value: "" as const, label: t("adm.all") }, ...JOB_GROUPS.map((g) => ({ value: g, label: t(`adm.group_${g}`) }))]} />
          <div className="flex w-full flex-wrap items-center gap-2 xl:ml-auto xl:w-auto">
            {customer && <Button onClick={() => again(setCustomer)("")}>{t("adm.oneCustomer")}<X className="size-4" aria-hidden /></Button>}
            <Select aria-label={t("job.website")} className="h-10 w-auto max-w-60 rounded-lg" value={website} onChange={again(setWebsite)} options={[{ value: "", label: t("published.allWebsites") }, ...sites.map((w) => ({ value: w.key, label: w.name }))]} />
            <SearchBox value={q} onChange={again(setQ)} label={t("adm.searchJob")} />
          </div>
        </div>
        <Loader<Page<AdminJob>> path={`/admin/jobs${query({ group, website, customer, q: search, page })}`}>
          {({ items, total, pageSize }) => !items.length ? <Empty title={t("adm.noJobs")} /> : (
            <>
              <ul>
                {items.map((j) => (
                  <li key={j.id} className="border-b border-line last:border-0">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-5 py-3.5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_9rem_minmax(0,1.6fr)_auto]">
                      <div className="min-w-0"><CustomerLink id={j.organizationId} name={j.organizationName} /><p className="text-xs text-muted">{formatDate(j.createdAt, lang)}</p></div>
                      <div className="order-3 min-w-0 lg:order-none"><p className="truncate">{j.websiteName}</p><p className="truncate text-xs text-muted">{j.propertyCode} · {j.propertyTitle}</p></div>
                      <div className="order-2 lg:order-none"><StatusDot status={j.status} /><p className="mt-0.5 text-xs text-muted">{formatDuration(j.startedAt, j.finishedAt)}</p></div>
                      <p className="order-4 col-span-2 text-xs text-slate-600 [overflow-wrap:anywhere] lg:order-none lg:col-span-1">{j.message}</p>
                      <div className="order-5 col-span-2 flex justify-end gap-1 lg:order-none lg:col-span-1">
                        {j.publishedUrl && <a href={j.publishedUrl} target="_blank" rel="noreferrer noopener" aria-label={t("published.open")} title={t("published.open")} className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-slate-100"><ExternalLink className="size-4" aria-hidden /></a>}
                        <Button size="sm" variant="ghost" aria-expanded={open === j.id} onClick={() => setOpen(open === j.id ? "" : j.id)}>{t("adm.log")}<ChevronDown className={clsx("size-3.5", open === j.id && "rotate-180")} aria-hidden /></Button>
                      </div>
                    </div>
                    {open === j.id && <Log id={j.id} />}
                  </li>
                ))}
              </ul>
              {total > pageSize && <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />}
            </>
          )}
        </Loader>
      </Panel>
    </>
  );
}
