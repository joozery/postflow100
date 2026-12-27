"use client";

import { ArrowLeft, Ban, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Grid, Loader } from "@/components/ui/data";
import { Field, Input } from "@/components/ui/form";
import { Card, Empty, PageHeader, StatusBadge, table } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { PaymentTable } from "./payments";
import { StateBadge } from "./parts";
import type { CustomerDetail } from "./types";

const DAY = 86_400_000;
const EXTRA = [7, 30, 180, 365];
/** The date in Thailand, as a date box wants it. */
const day = (time: number) => new Date(time).toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });

function Membership({ customer, loadedAt }: { customer: CustomerDetail; loadedAt: number }) {
  const { t, lang } = useI18n();
  const ends = customer.endsAt ? Date.parse(customer.endsAt) : 0;
  const [date, setDate] = useState(ends ? day(ends) : "");
  const save = useAction((body: { endsAt?: string; suspended?: boolean; planCode?: string }) => api(`/admin/customers/${customer.id}`, { method: "PATCH", body }));
  const suspended = customer.state === "suspended";
  const until = date ? `${date}T23:59:59+07:00` : "";
  return (
    <Card title={t("adm.membership")}>
      <div className="space-y-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <StateBadge customer={customer} />
          <span>{customer.endsAt ? t("adm.until", { date: formatDate(customer.endsAt, lang) }) : t("adm.neverPaid")}</span>
        </div>

        <div>
          <Field label={t("adm.setEnd")} className="max-w-60"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <div className="mt-2 flex flex-wrap gap-2">
            {EXTRA.map((days) => <Button key={days} size="sm" onClick={() => setDate(day(Math.max(ends, loadedAt) + days * DAY))}>{t("adm.addDays", { days })}</Button>)}
          </div>
          <div className="mt-3">
            <Confirm title={t("adm.confirmEnd", { name: customer.name })} description={until ? t("adm.until", { date: formatDate(until, lang, false) }) : ""} onConfirm={() => save.mutate({ endsAt: until })}>
              <Button variant="primary" loading={save.isPending} disabled={!date || (!!ends && date === day(ends))}>{t("adm.saveEnd")}</Button>
            </Confirm>
          </div>
        </div>

        <Field label={t("adm.plan")} className="max-w-60">
          <Select value={customer.planCode ?? ""} options={[...(customer.planCode ? [] : [{ value: "", label: "—" }]), ...customer.plans.map((p) => ({ value: p.code, label: p.name }))]} onChange={(planCode) => { if (planCode && planCode !== customer.planCode) save.mutate({ planCode }); }} />
        </Field>

        {!customer.isAdmin && (
          <div className="border-t border-line pt-4">
            <p className="mb-3 text-xs text-muted">{t(suspended ? "adm.reopenHint" : "adm.suspendHint")}</p>
            <Confirm title={t(suspended ? "adm.confirmReopen" : "adm.confirmSuspend", { name: customer.name })} description={t(suspended ? "adm.reopenHint" : "adm.suspendHint")} onConfirm={() => save.mutate({ suspended: !suspended })}>
              <Button variant={suspended ? "secondary" : "danger"} disabled={save.isPending}>
                {suspended ? <RotateCcw className="size-4" aria-hidden /> : <Ban className="size-4" aria-hidden />}{t(suspended ? "adm.reopen" : "adm.suspend")}
              </Button>
            </Confirm>
          </div>
        )}
      </div>
    </Card>
  );
}

export function Customer({ id }: { id: string }) {
  const { t, lang } = useI18n();
  const [loadedAt] = useState(() => Date.now());
  return (
    <>
      <Link href="/admin/customers" className="mb-3 inline-flex items-center gap-1.5 text-muted hover:text-primary"><ArrowLeft className="size-4" aria-hidden />{t("adm.nav_customers")}</Link>
      <Loader<CustomerDetail> path={`/admin/customers/${id}`}>
        {(c) => (
          <>
            <PageHeader title={c.name} description={[c.ownerName, c.ownerEmail, t("adm.joinedAt", { date: formatDate(c.createdAt, lang, false) })].filter(Boolean).join(" · ")} />
            <div className="grid items-start gap-5 xl:grid-cols-[24rem_1fr]">
              <div className="space-y-5">
                <Membership key={c.endsAt ?? ""} customer={c} loadedAt={loadedAt} />
                <Card title={t("adm.members")}>
                  <ul className="divide-y divide-line px-4">
                    {c.members.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                        <span className="min-w-0">{m.name}<span className="block truncate text-xs text-muted">{m.email}</span></span>
                        <span className="text-xs text-muted">{t(`role.${m.role}`)}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
              <div className="min-w-0 space-y-5">
                <dl className="grid grid-cols-3 gap-3">
                  {([["properties", c.properties], ["listings", c.listings], ["jobsMonth", c.jobsThisMonth]] as const).map(([key, value]) => (
                    <div key={key} className="rounded-lg border border-line bg-surface p-4"><dt className="text-xs text-muted">{t(`adm.${key}`)}</dt><dd className="mt-1 text-2xl font-semibold text-[#14264a]">{formatNumber(value, lang)}</dd></div>
                  ))}
                </dl>
                <Card title={t("adm.payments")}><PaymentTable customer={c.id} /></Card>
                <Card title={t("adm.accounts")} actions={<Link href={`/admin/jobs?customer=${c.id}`} className="text-xs font-medium text-primary hover:underline">{t("adm.seeJobs")}</Link>}>
                  {!c.accounts.length ? <Empty title={t("adm.noAccounts")} /> : (
                    <Grid head={["job.website", "common.status", "adm.lastChecked"]}>
                      {c.accounts.map((a) => (
                        <tr key={a.id}>
                          <td className={`${table.td} pl-4`}>{a.label}<p className="text-xs text-muted">{a.websiteKey}</p></td>
                          <td className={table.td}><StatusBadge status={a.status} />{a.lastError && <p className="mt-1 max-w-md text-xs text-error">{a.lastError}</p>}</td>
                          <td className={`${table.td} whitespace-nowrap text-muted`}>{formatDate(a.lastCheckedAt, lang)}</td>
                        </tr>
                      ))}
                    </Grid>
                  )}
                </Card>
                <Card title={t("adm.recentActivity")}>
                  {!c.activity.length ? <Empty /> : (
                    <ul className="divide-y divide-line px-4">
                      {c.activity.map((a) => (
                        <li key={a.id} className="flex flex-wrap justify-between gap-x-4 py-2.5">
                          <span className="min-w-0 [overflow-wrap:anywhere]">{t(`act.${a.action}`)} <span className="text-muted">{a.target}</span></span>
                          <span className="text-xs text-muted">{formatDate(a.createdAt, lang)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </div>
          </>
        )}
      </Loader>
    </>
  );
}
