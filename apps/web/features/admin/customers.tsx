"use client";

import clsx from "clsx";
import { CalendarPlus } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/data";
import { Field, Input } from "@/components/ui/form";
import { Empty, Pagination } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { query } from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Page } from "@/types";
import { DAY, EXTRA, day, useSave } from "./customer";
import { Avatar, CustomerCell, Heading, Modal, Panel, SearchBox, STATE, Table, TONE } from "./parts";
import { STATES, type CustomerRow, type State } from "./types";

/** Every state with its number, as the top edge of the list; pressing one filters it. */
function States({ value, summary, onChange }: { value: State | ""; summary: Partial<Record<State, number>>; onChange: (state: State | "") => void }) {
  const { t, lang } = useI18n();
  const all = Object.values(summary).reduce((a, b) => a + b, 0);
  return (
    <div role="group" aria-label={t("common.status")} className="grid grid-cols-3 gap-px bg-line lg:grid-cols-6">
      {(["", ...STATES] as const).map((state) => {
        const chosen = value === state;
        const count = state ? summary[state] ?? 0 : all;
        return (
          <button key={state} type="button" aria-pressed={chosen} onClick={() => onChange(state)}
            className={clsx("relative px-3 py-3.5 text-left -outline-offset-2 sm:px-5 sm:py-4", chosen ? "bg-blue-50/60 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary" : "bg-surface hover:bg-slate-50")}>
            <span className={clsx("flex items-center gap-2 text-xs sm:text-sm", chosen ? "font-medium text-[#14264a]" : "text-slate-600")}>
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

const BADGE: Record<State, string> = {
  active: "bg-green-50 text-green-800", expiring: "bg-amber-50 text-amber-800", expired: "bg-red-50 text-red-800",
  unpaid: "bg-slate-100 text-slate-700", suspended: "bg-slate-100 text-slate-700",
};

function Badge({ state }: { state: State }) {
  const { t } = useI18n();
  return <span className={clsx("inline-block rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", BADGE[state])}>{t(`adm.state_${state}`)}</span>;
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
  const [sort, setSort] = useState("newest");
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
  // Only a membership that needs renewing gets a framed button; the rest stay quiet.
  const extend = (c: CustomerRow) => (
    <Button variant={c.state === "active" || c.state === "suspended" ? "ghost" : "secondary"} className="relative z-10" aria-label={`${t("adm.renew")} ${c.name}`} onClick={() => setExtending(c)}>
      <CalendarPlus className="size-4 text-muted" aria-hidden />{t("adm.renew")}
    </Button>
  );

  return (
    <>
      <Heading title={t("adm.nav_customers")} hint={t("adm.customersHint")} />
      <Loader<Page<CustomerRow> & { summary: Partial<Record<State, number>> }> path={`/admin/customers${query({ q: search, state, sort, page })}`}>
        {({ items, total, pageSize, summary }) => (
          <>
            <Panel>
              <States value={state} summary={summary} onChange={(next) => { setState(next); setPage(1); }} />
              <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3.5 sm:px-5">
                <SearchBox value={q} onChange={(next) => { setQ(next); setPage(1); }} label={t("adm.searchCustomer")} className="sm:w-80" />
                <p className="text-muted tabular-nums" aria-live="polite">{t("adm.foundCustomers", { count: formatNumber(total, lang) })}</p>
                <Select aria-label={t("adm.sortBy")} value={sort} onChange={(next) => { setSort(next); setPage(1); }} className="ml-auto h-10 w-auto rounded-lg"
                  options={[{ value: "newest", label: t("adm.sort_newest") }, { value: "urgent", label: t("adm.sort_urgent") }]} />
              </div>
              {!items.length ? <div className="border-t border-line"><Empty title={t("adm.noMatch")} /></div> : (
                <>
                  <div className="max-xl:hidden">
                    <Table head={[{ key: "adm.customer" }, { key: "common.status" }, { key: "adm.left" }, { key: "adm.joined" }, { key: "adm.properties", right: true }, { key: "adm.listings", right: true }, { key: "adm.jobsMonth", right: true }, { key: "adm.manage", right: true }]}>
                      {items.map((c) => (
                        <tr key={c.id} className="relative">
                          <td><CustomerCell customer={c} wholeRow /></td>
                          <td><Badge state={c.state} /></td>
                          <td className="whitespace-nowrap">{left(c)}{c.endsAt && <p className="text-xs text-muted">{t("adm.untilDate", { date: formatDate(c.endsAt, lang, false) })}</p>}</td>
                          <td className="whitespace-nowrap text-muted">{formatDate(c.createdAt, lang, false)}</td>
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
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"><Badge state={c.state} />{left(c)}</p>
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
