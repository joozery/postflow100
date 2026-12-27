"use client";

import clsx from "clsx";
import { BadgeCheck, Check, Clock, Copy, Lock } from "lucide-react";
import { useState } from "react";
import { BankLogo } from "@/components/ui/bank-logo";
import { Button } from "@/components/ui/button";
import { Grid, Loader } from "@/components/ui/data";
import { Input } from "@/components/ui/form";
import { Card, PageHeader, StatusBadge, table } from "@/components/ui/misc";
import { toast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useCan, useGet } from "@/hooks/use-api";
import { api, query } from "@/lib/api";
import { findBank, formatAccount } from "@/lib/banks";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Billing } from "@/types";
import { SlipUpload } from "./slip-upload";

const INCLUDED = ["billing.feature.listings", "billing.feature.publish", "billing.feature.bump"];

export function Subscription() {
  return <Loader<Billing> path="/billing">{(data) => <Membership data={data} />}</Loader>;
}

function Step({ number, title }: { number: number; title: string }) {
  return (
    <h2 className="mb-3 flex items-center gap-2 font-semibold">
      <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-white">{number}</span>
      {title}
    </h2>
  );
}

function Membership({ data }: { data: Billing }) {
  const { t, lang } = useI18n();
  const { manage } = useCan();
  const [months, setMonths] = useState(data.options[0]?.months ?? 1);
  const [slip, setSlip] = useState<File | null>(null);
  const [typed, setTyped] = useState("");
  const [applied, setApplied] = useState("");
  const quote = useGet<Billing>(`/billing${query({ coupon: applied })}`, { enabled: !!applied });
  const coupon = applied ? (quote.data?.coupon ?? "") : "";
  const options = coupon && quote.data ? quote.data.options : data.options;
  const send = useAction(async (file: File) => {
    const body = new FormData();
    body.set("file", file);
    body.set("months", String(months));
    body.set("coupon", coupon);
    await api("/billing/payments", { method: "POST", body });
    setSlip(null);
  });

  const info = data.paymentInfo;
  const bank = findBank(info.bankCode);
  const chosen = options.find((o) => o.months === months) ?? options[0];
  const pending = data.payments.some((p) => p.status === "pending");
  const StateIcon = data.active ? BadgeCheck : pending ? Clock : Lock;

  const copy = async (value: string) => {
    await navigator.clipboard.writeText(value);
    toast(t("facebook.copied"));
  };
  const copyable = (label: string, shown: string, value: string) => (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className="truncate text-xl font-bold tracking-wide tabular-nums select-all">{shown}</p>
      </div>
      <Button size="sm" onClick={() => void copy(value)} aria-label={`${t("billing.copy")} ${label}`}><Copy className="size-3.5" />{t("billing.copy")}</Button>
    </div>
  );

  if (data.suspended)
    return (
      <div className="mx-auto max-w-5xl">
        <PageHeader title={t("nav.subscription")} />
        <p role="status" className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 font-semibold"><Lock className="size-6 shrink-0 text-amber-600" aria-hidden />{t("billing.suspended")}</p>
      </div>
    );

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={t("nav.subscription")} description={t("subscription.hint")} />

      <div role="status" className={clsx("mb-5 flex items-center gap-3 rounded-xl border p-4", data.active ? "border-green-200 bg-green-50" : "border-amber-200 bg-amber-50")}>
        <StateIcon className={clsx("size-8 shrink-0", data.active ? "text-success" : "text-amber-600")} aria-hidden />
        <div>
          <p className="font-semibold">
            {data.active && data.expiresAt ? t("billing.activeUntil", { date: formatDate(data.expiresAt, lang) }) : t(pending ? "billing.waiting" : "billing.inactive")}
          </p>
          <p className="text-xs text-muted">{t(data.active ? "billing.renewHint" : "billing.lockedHint")}</p>
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_24rem]">
        <section className="rounded-xl border border-line bg-surface p-5">
          <Step number={1} title={t("billing.choose")} />
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">{t("billing.choose")}</legend>
            {options.map((o) => (
              <label key={o.months} className={clsx("relative cursor-pointer rounded-xl border-2 p-4 in-data-keyboard:focus-within:ring-2 in-data-keyboard:focus-within:ring-primary", months === o.months ? "border-primary bg-blue-50" : "border-line hover:border-slate-300")}>
                <input type="radio" name="package" className="sr-only" checked={months === o.months} onChange={() => setMonths(o.months)} />
                <span className={clsx("absolute top-3 right-3 flex size-5 items-center justify-center rounded-full border", months === o.months ? "border-primary bg-primary text-white" : "border-line bg-surface")} aria-hidden>
                  {months === o.months && <Check className="size-3.5" />}
                </span>
                <span className="block font-medium">{t(o.months ? "billing.months" : "billing.trial", { months: o.months })}</span>
                <span className="mt-1 block text-3xl font-bold">฿{formatNumber(o.priceThb, lang)}</span>
                {o.fullPriceThb !== undefined && o.fullPriceThb > o.priceThb && (
                  <span className="block text-sm text-muted line-through">฿{formatNumber(o.fullPriceThb, lang)}</span>
                )}
                <span className="text-xs text-muted">{t("billing.perDays", { days: o.days })}</span>
              </label>
            ))}
          </fieldset>
          <form className="mt-4 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); setApplied(typed.trim()); }}>
            <Input className="max-w-52 uppercase" value={typed} maxLength={40} onChange={(e) => setTyped(e.target.value)} placeholder={t("billing.coupon")} aria-label={t("billing.coupon")} />
            <Button type="submit" disabled={!typed.trim()} loading={quote.isFetching}>{t("billing.couponApply")}</Button>
            {applied && quote.data && !quote.isFetching && (
              <p role="status" className={clsx("text-sm", coupon ? "text-success" : "text-error")}>
                {coupon ? t("billing.couponApplied", { code: coupon }) : t("billing.couponInvalid")}
              </p>
            )}
          </form>
          <ul className="mt-5 grid gap-2 border-t border-line pt-4 sm:grid-cols-2">
            {INCLUDED.map((key) => (
              <li key={key} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />{t(key)}</li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-line bg-surface p-5">
          <Step number={2} title={t("billing.transferStep")} />
          {!info.accountName ? <p className="text-muted">{t("billing.noAccount")}</p> : (
            <div className="overflow-hidden rounded-xl border border-line">
              <div className="h-1.5 bg-primary" style={bank && { backgroundColor: bank.color }} />
              <div className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  {bank && <BankLogo code={bank.code} className="size-11" />}
                  <div className="min-w-0">
                    {bank && <p className="text-xs text-muted">{bank[lang]}</p>}
                    <p className="font-semibold">{info.accountName}</p>
                  </div>
                </div>
                {info.accountNumber && copyable(t("billing.accountNumber"), formatAccount(info.accountNumber), info.accountNumber)}
                {info.promptpayId && copyable(t("billing.promptpay"), info.promptpayId, info.promptpayId)}
                {chosen && <div className="border-t border-line pt-3">{copyable(t("billing.amount"), `฿${formatNumber(chosen.priceThb, lang)}`, String(chosen.priceThb))}</div>}
              </div>
            </div>
          )}

          <div className="mt-5">
            <Step number={3} title={t("billing.attach")} />
            {pending ? <p className="text-warning">{t("billing.waiting")}</p> : !manage ? <p className="text-muted">{t("billing.ownerOnly")}</p> : info.accountName && (
              <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (slip) send.mutate(slip); }}>
                <SlipUpload file={slip} onChange={setSlip} />
                <Button type="submit" variant="primary" className="w-full" disabled={!slip} loading={send.isPending}>{t("billing.send")}</Button>
              </form>
            )}
          </div>
        </section>
      </div>

      {data.payments.length > 0 && (
        <div className="mt-5">
          <Card title={t("billing.history")}>
            <Grid head={["billing.date", "billing.package", "billing.amount", "billing.status"]}>
              {data.payments.map((p) => (
                <tr key={p.id}>
                  <td className={table.td}>{formatDate(p.createdAt, lang)}</td>
                  <td className={table.td}>{t((p.months ?? 1) ? "billing.months" : "billing.trial", { months: p.months ?? 1 })}</td>
                  <td className={table.td}>฿{formatNumber(p.amountThb, lang)}</td>
                  <td className={table.td}><StatusBadge status={p.status} /></td>
                </tr>
              ))}
            </Grid>
          </Card>
        </div>
      )}
    </div>
  );
}
