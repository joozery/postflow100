"use client";

import clsx from "clsx";
import { CalendarPlus } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/data";
import { Field, Input } from "@/components/ui/form";
import { Empty, Pagination } from "@/components/ui/misc";
import { query } from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Page } from "@/types";
import { DAY, EXTRA, day, useSave } from "./customer";
import { Avatar, CustomerCell, Heading, Modal, Panel, SearchBox, STATE, StateDot, Table, TONE } from "./parts";
import { STATES, type CustomerRow, type State } from "./types";

/** Every state with its number; pressing one filters the list. */
function States({ value, summary, onChange }: { value: State | ""; summary: Partial<Record<State, number>>; onChange: (state: State | "") => void }) {
  const { t, lang } = useI18n();
  const all = Object.values(summary).reduce((a, b) => a + b, 0);
  return (
    <div role="group" aria-label={t("common.status")} className="mb-5 grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-6">
      {(["", ...STATES] as const).map((state) => {
        const chosen = value === state;
        const count = state ? summary[state] ?? 0 : all;
        return (
          <button key={state} type="button" aria-pressed={chosen} onClick={() => onChange(state)}
            className={clsx("rounded-xl border px-3 py-3 text-left sm:px-4", chosen ? "border-[#14264a] bg-surface ring-1 ring-[#14264a]" : "border-line bg-surface hover:border-slate-300")}>
            <span className="flex items-center gap-2 text-xs text-slate-600 sm:text-sm">
              {state && <span className={clsx("size-2 shrink-0 rounded-full", TONE[STATE[state]])} aria-hidden />}
              <span className="truncate">{state ? t(`adm.state_${state}`) : t("adm.all")}</span>
            </span>
            <span className={clsx("mt-1 block text-2xl font-semibold tabular-nums", count ? "text-[#14264a]" : "text-slate-400")}>{formatNumber(count, lang)}</span>
          </button>
        );
      })}
    </div>
  );
}

function Extend({ customer, now, onClose }: { customer: CustomerRow; now: number; onClose: () => void }) {
  const { t, lang } = useI18n();
  const save = useSave(customer.id);
  const ends = customer.endsAt ? Date.parse(customer.endsAt) : 0;
  const after = (days: number) => day(Math.max(ends, now) + days * DAY);
  const [date, setDate] = useState(() => after(30));
  const until = date ? `${date}T23:59:59+07:00` : "";
  return (
    <Modal title={`${t("adm.renew")} ${customer.name}`} hint={ends ? t(ends > now ? "adm.renewHint" : "adm.overdue", { date: formatDate(customer.endsAt, lang, false), days: formatNumber(Math.max(1, Math.floor((now - ends) / DAY)), lang) }) : t("adm.neverPaid")} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate({ endsAt: until }, { onSuccess: onClose }); }}>
        {customer.state === "suspended" && <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2.5 text-amber-900">{t("adm.suspendedNote")}</p>}
        <div role="group" aria-label={t("adm.renewBy")} className="grid grid-cols-4 gap-2">
          {EXTRA.map((days) => (
            <button key={days} type="button" aria-pressed={date === after(days)} onClick={() => setDate(after(days))}
              className={clsx("h-11 rounded-lg border font-medium whitespace-nowrap", date === after(days) ? "border-primary bg-blue-50 text-blue-800" : "border-line hover:bg-slate-50")}>{t("adm.addDays", { days })}</button>
          ))}
        </div>
        <Field label={t("adm.ownDate")} className="mt-4"><Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <dl className="mt-5 flex items-baseline justify-between gap-3 border-t border-line pt-4"><dt className="text-muted">{t("adm.newEnd")}</dt><dd className="text-lg font-semibold text-[#14264a]">{until ? formatDate(until, lang, false) : "—"}</dd></dl>
        <Button type="submit" variant="primary" className="mt-4 h-11 w-full" loading={save.isPending} disabled={!date || (!!ends && date === day(ends))}>{t("adm.renew")}</Button>
      </form>
    </Modal>
  );
}

export function Customers({ initial, search: first }: { initial: State | ""; search: string }) {
  const { t, lang } = useI18n();
  const [state, setState] = useState<State | "">(initial);
  const [q, setQ] = useState(first);
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());
  const [extending, setExtending] = useState<CustomerRow | null>(null);
  const search = useDeferredValue(q.trim());

  const left = (c: CustomerRow) => {
    if (!c.endsAt) return <span className="text-muted">{t("adm.neverPaid")}</span>;
    const days = Math.ceil((Date.parse(c.endsAt) - now) / DAY);
    return (
      <span className={clsx("font-medium", c.state === "expiring" && "text-amber-700", c.state === "expired" && "text-red-700")}>
        {days > 0 ? t("adm.daysLeft", { days: formatNumber(days, lang) }) : t("adm.overdue", { days: formatNumber(Math.max(1, -days), lang) })}
      </span>
    );
  };
  const extend = (c: CustomerRow) => <Button className="relative z-10" aria-label={`${t("adm.renew")} ${c.name}`} onClick={() => setExtending(c)}><CalendarPlus className="size-4 text-muted" aria-hidden />{t("adm.renew")}</Button>;

  return (
    <>
      <Heading title={t("adm.nav_customers")} hint={t("adm.customersHint")} />
      <Loader<Page<CustomerRow> & { summary: Partial<Record<State, number>> }> path={`/admin/customers${query({ q: search, state, page })}`}>
        {({ items, total, pageSize, summary }) => (
          <>
            <States value={state} summary={summary} onChange={(next) => { setState(next); setPage(1); }} />
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <h2 className="text-[15px] font-semibold text-[#14264a]">{state ? t(`adm.state_${state}`) : t("adm.all")} <span className="ml-1 font-normal text-muted">{t("adm.foundCustomers", { count: formatNumber(total, lang) })}</span></h2>
                <SearchBox value={q} onChange={(next) => { setQ(next); setPage(1); }} label={t("adm.searchCustomer")} />
              </div>
              {!items.length ? <div className="border-t border-line"><Empty title={t("adm.noMatch")} /></div> : (
                <>
                  <div className="max-xl:hidden">
                    <Table head={[{ key: "adm.customer" }, { key: "common.status" }, { key: "adm.left" }, { key: "adm.properties", right: true }, { key: "adm.listings", right: true }, { key: "adm.jobsMonth", right: true }, { key: "adm.manage", right: true }]}>
                      {items.map((c) => (
                        <tr key={c.id} className="relative">
                          <td><CustomerCell customer={c} wholeRow /></td>
                          <td><StateDot customer={c} /></td>
                          <td className="whitespace-nowrap">{left(c)}{c.endsAt && <p className="text-xs text-muted">{t("adm.untilDate", { date: formatDate(c.endsAt, lang, false) })}</p>}</td>
                          {[c.properties, c.listings, c.jobsThisMonth].map((n, i) => <td key={i} className={clsx("text-right tabular-nums", !n && "text-slate-400")}>{formatNumber(n, lang)}</td>)}
                          <td className="text-right">{extend(c)}</td>
                        </tr>
                      ))}
                    </Table>
                  </div>
                  <ul className="xl:hidden">
                    {items.map((c) => (
                      <li key={c.id} className="relative flex items-center gap-3 border-t border-line px-4 py-3.5">
                        <Avatar name={c.name} />
                        <div className="min-w-0 flex-1">
                          <Link href={`/admin/customers/${c.id}`} className="block truncate font-medium text-[#14264a] after:absolute after:inset-0">{c.name || "—"}</Link>
                          <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs"><StateDot customer={c} />{left(c)}</p>
                        </div>
                        {extend(c)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {total > pageSize && <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />}
            </Panel>
          </>
        )}
      </Loader>
      {extending && <Extend customer={extending} now={now} onClose={() => setExtending(null)} />}
    </>
  );
}
