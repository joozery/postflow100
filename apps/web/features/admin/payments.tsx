"use client";

import { ExternalLink, ImageOff, ReceiptText, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/data";
import { Empty, Pagination } from "@/components/ui/misc";
import { useAction } from "@/hooks/use-action";
import { api, query } from "@/lib/api";
import { formatDate, formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Page } from "@/types";
import { CustomerLink, Heading, Panel, StatusDot, Table, Tabs } from "./parts";
import type { AdminPayment } from "./types";

const STATUSES = ["pending", "approved", "rejected", ""] as const;
const CHECKED = ["not_configured", "200000", "200200"];

/** The slip in full beside what was ordered, so approving is one look and one press. */
function Slip({ payment, onClose }: { payment: AdminPayment; onClose: () => void }) {
  const { t, lang } = useI18n();
  const [broken, setBroken] = useState(false);
  const review = useAction((action: "approve" | "reject") => api(`/admin/payments/${payment.id}/${action}`, { method: "POST" }));
  const act = (action: "approve" | "reject") => review.mutate(action, { onSuccess: onClose });
  const months = payment.months ?? 1;
  const facts = [
    ["adm.customer", payment.organizationName],
    ["adm.package", `${t(months ? "billing.months" : "billing.trial", { months })} · ${t("billing.perDays", { days: payment.days })}`],
    ["billing.coupon", payment.coupon],
    ["billing.date", formatDate(payment.createdAt, lang)],
    ["adm.reviewed", payment.reviewedAt && formatDate(payment.reviewedAt, lang)],
  ] as const;
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-900/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed top-1/2 left-1/2 z-50 grid max-h-[92vh] w-[min(94vw,50rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl bg-surface shadow-xl md:grid-cols-2">
          <div className="flex min-h-52 items-center justify-center bg-slate-100 p-4">
            {broken ? <p className="flex flex-col items-center gap-2 text-muted"><ImageOff className="size-6" aria-hidden />{t("adm.slipMissing")}</p> : (
              /* eslint-disable-next-line @next/next/no-img-element -- a private, signed address */
              <img src={payment.slipUrl} alt={t("billing.slip")} onError={() => setBroken(true)} className="max-h-[50vh] rounded object-contain md:max-h-[80vh]" />
            )}
          </div>
          <div className="flex flex-col p-6">
            <div className="flex items-start justify-between gap-3">
              <div><Dialog.Title className="text-muted">{t("billing.amount")}</Dialog.Title><p className="mt-1 text-3xl font-semibold text-[#14264a]">{formatPrice(payment.amountThb, lang)}</p></div>
              <Dialog.Close className="-mt-1 -mr-2 rounded-lg p-2 text-muted hover:bg-slate-100" aria-label={t("adm.closeSlip")}><X className="size-5" aria-hidden /></Dialog.Close>
            </div>
            <p className="mt-2"><StatusDot status={payment.status} /></p>
            <dl className="mt-5 space-y-3 border-t border-line pt-5">
              {facts.map(([key, value]) => value && <div key={key} className="flex justify-between gap-4"><dt className="text-muted">{t(key)}</dt><dd className="text-right font-medium">{value}</dd></div>)}
            </dl>
            {payment.slipCheck && !CHECKED.includes(payment.slipCheck) && payment.status === "pending" && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">{t("billing.checkResult", { code: payment.slipCheck })}</p>}
            {!broken && <a href={payment.slipUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"><ExternalLink className="size-3.5" aria-hidden />{t("adm.fullSize")}</a>}
            {payment.status === "pending" && (
              <div className="mt-auto pt-6">
                <p className="mb-3 text-xs text-muted">{t("adm.approveHint")}</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="danger" disabled={review.isPending} onClick={() => act("reject")}>{t("billing.reject")}</Button>
                  <Button variant="primary" disabled={review.isPending} onClick={() => act("approve")}>{t("billing.approve")}</Button>
                </div>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Slips of one customer, or of everybody with one status. */
export function PaymentTable({ customer, status = "" }: { customer?: string; status?: string }) {
  const { t, lang } = useI18n();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AdminPayment | null>(null);
  return (
    <Loader<Page<AdminPayment>> path={`/admin/payments?status=${status}${query({ customer, page }).replace("?", "&")}`}>
      {({ items, total, pageSize }) => (
        <>
          {!items.length ? <Empty title={t(status === "pending" ? "adm.noPending" : "adm.noPayments")} /> : (
            <Table head={[...(customer ? [] : [{ key: "adm.customer" }]), { key: "adm.package" }, { key: "billing.date", wide: true }, { key: "common.status", wide: status !== "" || !!customer }, { key: "billing.amount", right: true }, { key: "billing.slip", right: true }]}>
              {items.map((p) => (
                <tr key={p.id}>
                  {!customer && <td><CustomerLink id={p.organizationId} name={p.organizationName} /></td>}
                  <td className="whitespace-nowrap">{t((p.months ?? 1) ? "billing.months" : "billing.trial", { months: p.months ?? 1 })}{p.coupon && <p className="text-xs text-muted">{p.coupon}</p>}<p className="text-xs text-muted sm:hidden">{formatDate(p.createdAt, lang, false)}</p></td>
                  <td className="whitespace-nowrap text-slate-600 max-sm:hidden">{formatDate(p.createdAt, lang)}</td>
                  <td className={status || customer ? "max-sm:hidden" : undefined}><StatusDot status={p.status} /></td>
                  <td className="text-right font-semibold whitespace-nowrap tabular-nums">{formatPrice(p.amountThb, lang)}</td>
                  <td className="text-right"><Button size="sm" variant={p.status === "pending" ? "primary" : "secondary"} onClick={() => setOpen(p)}><ReceiptText className="size-3.5" aria-hidden />{t(p.status === "pending" ? "adm.check" : "billing.viewSlip")}</Button></td>
                </tr>
              ))}
            </Table>
          )}
          {total > pageSize && <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />}
          {open && <Slip payment={open} onClose={() => setOpen(null)} />}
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
      <Heading title={t("adm.nav_payments")} hint={t("adm.paymentsHint")} />
      <Panel>
        <div className="flex p-4"><Tabs label={t("common.status")} value={status} onChange={setStatus} options={STATUSES.map((s) => ({ value: s, label: t(s ? `status.${s}` : "adm.all") }))} /></div>
        <PaymentTable key={status} status={status} />
      </Panel>
    </>
  );
}
