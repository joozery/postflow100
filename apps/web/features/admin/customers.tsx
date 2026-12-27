"use client";

import { useDeferredValue, useState } from "react";
import { Loader } from "@/components/ui/data";
import { Empty, Pagination } from "@/components/ui/misc";
import { query } from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Page } from "@/types";
import { CustomerCell, Heading, Panel, SearchBox, StateDot, Table, Tabs } from "./parts";
import { STATES, type CustomerRow, type State } from "./types";

const DAY = 86_400_000;

export function Customers({ initial, search: first }: { initial: State | ""; search: string }) {
  const { t, lang } = useI18n();
  const [state, setState] = useState<State | "">(initial);
  const [q, setQ] = useState(first);
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());
  const search = useDeferredValue(q.trim());
  const left = (ends: string | null) => {
    const days = ends ? Math.ceil((Date.parse(ends) - now) / DAY) : 0;
    return days > 0 && <p className="text-xs text-muted">{t("adm.daysLeft", { days: formatNumber(days, lang) })}</p>;
  };
  return (
    <>
      <Heading title={t("adm.nav_customers")} hint={t("adm.customersHint")} />
      <Loader<Page<CustomerRow> & { summary: Partial<Record<State, number>> }> path={`/admin/customers${query({ q: search, state, page })}`}>
        {({ items, total, pageSize, summary }) => (
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <Tabs
                label={t("common.status")} value={state} onChange={(next) => { setState(next); setPage(1); }}
                options={[{ value: "" as const, label: t("adm.all"), count: Object.values(summary).reduce((a, b) => a + b, 0) }, ...STATES.map((s) => ({ value: s, label: t(`adm.state_${s}`), count: summary[s] ?? 0 }))]}
              />
              <SearchBox value={q} onChange={(next) => { setQ(next); setPage(1); }} label={t("adm.searchCustomer")} />
            </div>
            {!items.length ? <Empty title={t("adm.noMatch")} /> : (
              <Table head={[{ key: "adm.customer" }, { key: "common.status" }, { key: "adm.endsAt" }, { key: "adm.properties", right: true }, { key: "adm.listings", right: true }, { key: "adm.jobsMonth", right: true }, { key: "adm.joined" }]}>
                {items.map((c) => (
                  <tr key={c.id}>
                    <td><CustomerCell customer={c} /></td>
                    <td><StateDot customer={c} /></td>
                    <td className="whitespace-nowrap">{formatDate(c.endsAt, lang, false)}{left(c.endsAt)}</td>
                    {[c.properties, c.listings, c.jobsThisMonth].map((n, i) => <td key={i} className="text-right tabular-nums">{formatNumber(n, lang)}</td>)}
                    <td className="whitespace-nowrap text-muted">{formatDate(c.createdAt, lang, false)}</td>
                  </tr>
                ))}
              </Table>
            )}
            {total > pageSize && <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />}
          </Panel>
        )}
      </Loader>
    </>
  );
}
