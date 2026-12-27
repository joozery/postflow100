"use client";

import { useDeferredValue, useState } from "react";
import { Grid, Loader } from "@/components/ui/data";
import { Card, Empty, PageHeader, Pagination, table } from "@/components/ui/misc";
import { query } from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Page } from "@/types";
import { CustomerLink, SearchBox, StateBadge, Tabs } from "./parts";
import { STATES, type CustomerRow, type State } from "./types";

export function Customers({ initial }: { initial: State | "" }) {
  const { t, lang } = useI18n();
  const [state, setState] = useState<State | "">(initial);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const search = useDeferredValue(q.trim());
  const number = `${table.td} tabular-nums`;
  return (
    <>
      <PageHeader title={t("adm.nav_customers")} description={t("adm.customersHint")} />
      <Loader<Page<CustomerRow> & { summary: Partial<Record<State, number>> }> path={`/admin/customers${query({ q: search, state, page })}`}>
        {({ items, total, pageSize, summary }) => (
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-3">
              <Tabs
                label={t("common.status")} value={state} onChange={(next) => { setState(next); setPage(1); }}
                options={[{ value: "" as const, label: t("adm.all"), count: Object.values(summary).reduce((a, b) => a + b, 0) }, ...STATES.map((s) => ({ value: s, label: t(`adm.state_${s}`), count: summary[s] ?? 0 }))]}
              />
              <SearchBox value={q} onChange={(next) => { setQ(next); setPage(1); }} label={t("adm.searchCustomer")} />
            </div>
            {!items.length ? <Empty title={t("adm.noMatch")} /> : (
              <Grid head={["adm.customer", "adm.owner", "common.status", "adm.endsAt", "adm.properties", "adm.listings", "adm.jobsMonth", "adm.joined"]}>
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className={`${table.td} min-w-40 pl-4`}><CustomerLink id={c.id} name={c.name} /></td>
                    <td className={table.td}>{c.ownerName}<p className="text-xs text-muted">{c.ownerEmail}</p></td>
                    <td className={table.td}><StateBadge customer={c} /></td>
                    <td className={`${table.td} whitespace-nowrap`}>{formatDate(c.endsAt, lang, false)}</td>
                    <td className={number}>{formatNumber(c.properties, lang)}</td>
                    <td className={number}>{formatNumber(c.listings, lang)}</td>
                    <td className={number}>{formatNumber(c.jobsThisMonth, lang)}</td>
                    <td className={`${table.td} whitespace-nowrap text-muted`}>{formatDate(c.createdAt, lang, false)}</td>
                  </tr>
                ))}
              </Grid>
            )}
            {total > pageSize && <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />}
          </Card>
        )}
      </Loader>
    </>
  );
}
