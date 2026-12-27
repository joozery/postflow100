"use client";

import { useState } from "react";
import { Loader } from "@/components/ui/data";
import { Empty, Pagination } from "@/components/ui/misc";
import { query } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Activity as Entry, Page } from "@/types";
import { CustomerLink, Heading, Panel } from "./parts";

type Row = Entry & { organizationId: string; organizationName: string };

export function Activity() {
  const { t, lang } = useI18n();
  const [page, setPage] = useState(1);
  const time = (value: string) => new Date(value).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
  return (
    <>
      <Heading title={t("adm.nav_activity")} hint={t("adm.activityHint")} />
      <Loader<Page<Row>> path={`/admin/activity${query({ page })}`}>
        {(data) => {
          const days = Object.entries(Object.groupBy(data.items, (a) => formatDate(a.createdAt, lang, false)));
          return (
            <div className="space-y-5">
              {!days.length && <Panel><Empty /></Panel>}
              {days.map(([day, rows = []]) => (
                <Panel key={day} title={day}>
                  <ul>
                    {rows.map((a) => (
                      <li key={a.id} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-3 border-t border-line px-5 py-3 lg:grid-cols-[3rem_minmax(0,1.6fr)_minmax(0,1fr)]">
                        <time className="text-muted tabular-nums">{time(a.createdAt)}</time>
                        <p className="[overflow-wrap:anywhere]"><span className="font-medium">{t(`act.${a.action}`)}</span> <span className="text-slate-600">{a.target}</span></p>
                        <p className="text-muted max-lg:col-start-2 lg:text-right"><CustomerLink id={a.organizationId} name={a.organizationName} /> · {a.userName}</p>
                      </li>
                    ))}
                  </ul>
                </Panel>
              ))}
              {data.total > data.pageSize && <Panel className="[&>div]:border-0"><Pagination page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} /></Panel>}
            </div>
          );
        }}
      </Loader>
    </>
  );
}
