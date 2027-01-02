"use client";

import { Ban, ChevronRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Loader } from "@/components/ui/data";
import { Field, Input } from "@/components/ui/form";
import { Empty } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Avatar, Figures, Panel, StateDot, StatusDot, Table } from "./parts";
import { PaymentTable } from "./payments";
import type { CustomerDetail } from "./types";
import { UsagePanel } from "./usage";

export const DAY = 86_400_000;
export const EXTRA = [7, 30, 180, 365];
/** The date in Thailand, as a date box wants it. */
export const day = (time: number) => new Date(time).toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });

export const useSave = (id: string) =>
  useAction((body: { endsAt?: string; suspended?: boolean; planCode?: string }) => api(`/admin/customers/${id}`, { method: "PATCH", body }));

function Switch({ customer }: { customer: CustomerDetail }) {
  const { t } = useI18n();
  const save = useSave(customer.id);
  const suspended = customer.state === "suspended";
  if (customer.isAdmin) return null;
  return (
    <Confirm title={t(suspended ? "adm.confirmReopen" : "adm.confirmSuspend", { name: customer.name })} description={t(suspended ? "adm.reopenHint" : "adm.suspendHint")} onConfirm={() => save.mutate({ suspended: !suspended })}>
      <Button variant={suspended ? "primary" : "danger"} loading={save.isPending}>
        {suspended ? <RotateCcw className="size-4" aria-hidden /> : <Ban className="size-4" aria-hidden />}{t(suspended ? "adm.reopen" : "adm.suspend")}
      </Button>
    </Confirm>
  );
}

function Membership({ customer, loadedAt }: { customer: CustomerDetail; loadedAt: number }) {
  const { t, lang } = useI18n();
  const ends = customer.endsAt ? Date.parse(customer.endsAt) : 0;
  const [date, setDate] = useState(ends ? day(ends) : "");
  const save = useSave(customer.id);
  const until = date ? `${date}T23:59:59+07:00` : "";
  const left = Math.ceil((ends - loadedAt) / DAY);
  return (
    <Panel title={t("adm.membership")}>
      <div className="px-5 pb-5">
        <p className="text-2xl font-semibold text-[#14264a]">{left > 0 ? t("adm.daysLeft", { days: formatNumber(left, lang) }) : t(ends ? "adm.state_expired" : "adm.neverPaid")}</p>
        {ends > 0 && <p className="mt-1 text-muted">{t("adm.until", { date: formatDate(customer.endsAt, lang) })}</p>}

        <div className="mt-5 space-y-3 border-t border-line pt-5">
          <Field label={t("adm.setEnd")}><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <div className="grid grid-cols-4 gap-2">
            {EXTRA.map((days) => <Button key={days} size="sm" onClick={() => setDate(day(Math.max(ends, loadedAt) + days * DAY))}>{t("adm.addDays", { days })}</Button>)}
          </div>
          <Confirm title={t("adm.confirmEnd", { name: customer.name })} description={until ? t("adm.until", { date: formatDate(until, lang, false) }) : ""} onConfirm={() => save.mutate({ endsAt: until })}>
            <Button variant="primary" className="w-full" loading={save.isPending} disabled={!date || (!!ends && date === day(ends))}>{t("adm.saveEnd")}</Button>
          </Confirm>
        </div>

        <Field label={t("adm.plan")} className="mt-5 border-t border-line pt-5">
          <Select value={customer.planCode ?? ""} options={[...(customer.planCode ? [] : [{ value: "", label: "—" }]), ...customer.plans.map((p) => ({ value: p.code, label: p.name }))]} onChange={(planCode) => { if (planCode && planCode !== customer.planCode) save.mutate({ planCode }); }} />
        </Field>
      </div>
    </Panel>
  );
}

export function Customer({ id }: { id: string }) {
  const { t, lang } = useI18n();
  const [loadedAt] = useState(() => Date.now());
  return (
    <Loader<CustomerDetail> path={`/admin/customers/${id}`}>
      {(c) => (
        <>
          <nav className="mb-4 flex items-center gap-1.5 text-muted"><Link href="/admin/customers" className="hover:text-primary hover:underline">{t("adm.nav_customers")}</Link><ChevronRight className="size-4" aria-hidden /><span className="truncate">{c.name}</span></nav>
          <div className="mb-6 flex flex-wrap items-center gap-4">
            <Avatar name={c.name} large />
            <div className="min-w-0 flex-1 basis-60">
              <h1 className="text-2xl font-semibold text-[#14264a]">{c.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted"><span className="text-text"><StateDot customer={c} /></span><span>{c.ownerEmail}</span><span>{t("adm.joinedAt", { date: formatDate(c.createdAt, lang, false) })}</span></div>
            </div>
            <Switch customer={c} />
          </div>
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
            <div className="min-w-0 space-y-5">
              <Figures items={([["properties", c.properties], ["listings", c.listings], ["jobsMonth", c.jobsThisMonth]] as const).map(([key, value]) => ({ label: t(`adm.${key}`), value: formatNumber(value, lang) }))} />
              <UsagePanel customer={c.id} today={day(loadedAt)} />
              <Panel title={t("adm.payments")}><PaymentTable customer={c.id} /></Panel>
              <Panel title={t("adm.accounts")} actions={<Link href={`/admin/jobs?customer=${c.id}`} className="text-xs font-medium text-primary hover:underline">{t("adm.seeJobs")}</Link>}>
                {!c.accounts.length ? <Empty title={t("adm.noAccounts")} /> : (
                  <Table head={[{ key: "adm.website" }, { key: "common.status" }, { key: "adm.lastChecked" }]}>
                    {c.accounts.map((a) => (
                      <tr key={a.id}>
                        <td><span className="font-medium">{a.websiteKey}</span>{a.label !== a.websiteKey && <p className="text-xs text-muted">{a.label}</p>}</td>
                        <td><StatusDot status={a.status} />{a.lastError && <p className="mt-1 max-w-md text-xs text-muted">{a.lastError}</p>}</td>
                        <td className="whitespace-nowrap text-muted">{formatDate(a.lastCheckedAt, lang)}</td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Panel>
              <Panel title={t("adm.recentActivity")}>
                {!c.activity.length ? <Empty /> : (
                  <ul>
                    {c.activity.map((a) => (
                      <li key={a.id} className="flex flex-wrap justify-between gap-x-4 border-t border-line px-5 py-3">
                        <span className="min-w-0 [overflow-wrap:anywhere]">{t(`act.${a.action}`)} <span className="text-muted">{a.target}</span></span>
                        <span className="text-xs text-muted">{formatDate(a.createdAt, lang)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
            <aside className="space-y-5 max-xl:order-first">
              <Membership key={c.endsAt ?? ""} customer={c} loadedAt={loadedAt} />
              <Panel title={t("adm.members")}>
                <ul>
                  {c.members.map((m) => (
                    <li key={m.id} className="flex items-center gap-3 border-t border-line px-5 py-3">
                      <Avatar name={m.name || m.email} />
                      <span className="min-w-0 flex-1"><span className="block truncate">{m.name}</span><span className="block truncate text-xs text-muted">{m.email} · {t(`role.${m.role}`)}</span></span>
                    </li>
                  ))}
                </ul>
              </Panel>
            </aside>
          </div>
        </>
      )}
    </Loader>
  );
}
