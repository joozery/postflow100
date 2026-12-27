"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Grid, Loader } from "@/components/ui/data";
import { Card, Empty, PageHeader, Pagination, StatusBadge, table } from "@/components/ui/misc";
import { useAction } from "@/hooks/use-action";
import { api, query } from "@/lib/api";
import { formatDate, formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Page } from "@/types";
import { CustomerLink, Tabs } from "./parts";
import type { AdminPayment } from "./types";

const STATUSES = ["pending", "approved", "rejected", ""] as const;

/** Slips of one customer, or of everybody with one status. */
export function PaymentTable({ customer, status = "" }: { customer?: string; status?: string }) {
  const { t, lang } = useI18n();
  const [page, setPage] = useState(1);
  const review = useAction((v: { id: string; action: "approve" | "reject" }) => api(`/admin/payments/${v.id}/${v.action}`, { method: "POST" }));
  const packageName = (p: AdminPayment) => t((p.months ?? 1) ? "billing.months" : "billing.trial", { months: p.months ?? 1 });
  return (
    <Loader<Page<AdminPayment>> path={`/admin/payments?status=${status}${query({ customer, page }).replace("?", "&")}`}>
      {({ items, total, pageSize }) => !items.length ? <Empty title={t(status === "pending" ? "adm.noPending" : "adm.noPayments")} /> : (
        <>
          <Grid head={["billing.slip", ...(customer ? [] : ["adm.customer"]), "billing.amount", "billing.date", "common.status"]}>
            {items.map((p) => (
              <tr key={p.id}>
                <td className={`${table.td} w-20 pl-4`}>
                  <a href={p.slipUrl} target="_blank" rel="noreferrer" title={t("billing.viewSlip")} className="block w-14 overflow-hidden rounded border border-line hover:border-primary">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a private, signed address */}
                    <img src={p.slipUrl} alt={t("billing.viewSlip")} loading="lazy" className="h-16 w-full object-cover object-top" />
                  </a>
                </td>
                {!customer && <td className={table.td}><CustomerLink id={p.organizationId} name={p.organizationName} /></td>}
                <td className={`${table.td} whitespace-nowrap`}><span className="font-semibold tabular-nums">{formatPrice(p.amountThb, lang)}</span><p className="text-xs text-muted">{packageName(p)}{p.coupon && ` · ${p.coupon}`}</p></td>
                <td className={`${table.td} whitespace-nowrap`}>{formatDate(p.createdAt, lang)}{p.reviewedAt && <p className="text-xs text-muted">{t("adm.reviewedAt", { date: formatDate(p.reviewedAt, lang) })}</p>}</td>
                <td className={table.td}>
                  {p.status !== "pending" ? <StatusBadge status={p.status} /> : (
                    <span className="flex gap-2">
                      {(["approve", "reject"] as const).map((action) => (
                        <Confirm key={action} title={`${t(`billing.${action}`)} ${formatPrice(p.amountThb, lang)}`} description={`${p.organizationName} · ${packageName(p)} · ${t("billing.perDays", { days: p.days })}`} onConfirm={() => review.mutate({ id: p.id, action })}>
                          <Button size="sm" variant={action === "approve" ? "primary" : "danger"} disabled={review.isPending}>{t(`billing.${action}`)}</Button>
                        </Confirm>
                      ))}
                    </span>
                  )}
                  {p.slipCheck && !["not_configured", "200000", "200200"].includes(p.slipCheck) && p.status === "pending" && <p className="mt-1 text-xs text-amber-700">{t("billing.checkResult", { code: p.slipCheck })}</p>}
                </td>
              </tr>
            ))}
          </Grid>
          {total > pageSize && <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />}
        </>
      )}
    </Loader>
  );
}

export function Payments() {
  const { t } = useI18n();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("pending");
  return (
    <>
      <PageHeader title={t("adm.nav_payments")} description={t("adm.paymentsHint")} />
      <Card>
        <div className="border-b border-line p-3">
          <Tabs label={t("common.status")} value={status} onChange={setStatus} options={STATUSES.map((s) => ({ value: s, label: t(s ? `status.${s}` : "adm.all") }))} />
        </div>
        <PaymentTable key={status} status={status} />
      </Card>
    </>
  );
}
