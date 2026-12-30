"use client";

import clsx from "clsx";
import { BadgeCheck, Check, ChevronDown, Clock, Copy, Lock, MessageCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BankLogo } from "@/components/ui/bank-logo";
import { Button } from "@/components/ui/button";
import { Grid, Loader } from "@/components/ui/data";
import { Input } from "@/components/ui/form";
import { Card, PageHeader, StatusBadge, table } from "@/components/ui/misc";
import { toast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useCan, useGet, useMe } from "@/hooks/use-api";
import { api, query } from "@/lib/api";
import { findBank, formatAccount } from "@/lib/banks";
import { formatDate, formatNumber } from "@/lib/format";
import lineQr from "@/lib/line-qr.svg";
import { useI18n } from "@/lib/i18n";
import { LINE_ID, LINE_URL, lineMessage } from "@/lib/line";
import type { Billing } from "@/types";
import { SlipUpload } from "./slip-upload";

const INCLUDED = ["billing.feature.listings", "billing.feature.publish", "billing.feature.bump"];

export function Subscription() {
  return <Loader<Billing> path="/billing">{(data) => <Membership data={data} />}</Loader>;
}

/** Ask on LINE, agree on a price, and the admin turns the package on. */
function AskAdmin({ message, email }: { message: string; email: string }) {
  const { t } = useI18n();
  const button = "h-12 w-full items-center justify-center gap-2 rounded-lg bg-green-700 px-4 text-base font-semibold text-white hover:bg-green-800";
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-[#14264a]">{t("join.askTitle")}</h2>
        <p className="mt-1 text-muted">{t("join.askText")}</p>
        {/* A phone opens the chat with the message ready; a computer scans the code instead. */}
        <a href={lineMessage(message)} target="_blank" rel="noopener noreferrer" className={clsx(button, "mt-5 hidden pointer-coarse:flex")}><MessageCircle className="size-5" aria-hidden />{t("join.askButton")}</a>
        <div className="mt-5 flex items-center gap-5 pointer-coarse:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- a small static SVG */}
          <img src={lineQr.src} alt={t("join.qr", { id: LINE_ID })} className="size-32 shrink-0 rounded-lg border border-line" />
          <div className="min-w-0">
            <p className="text-muted">{t("join.scan")}</p>
            <p className="mt-1 text-xl font-semibold text-[#14264a]">{LINE_ID}</p>
            <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-medium text-primary hover:underline">{t("join.open")}</a>
          </div>
        </div>
        <div className="mt-5 rounded-lg bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted">{t("join.message")}</p>
            <CopyButton value={message} label={t("join.message")} />
          </div>
          <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{message}</p>
        </div>
        {email && <p className="mt-2 text-xs text-muted">{t("join.why")}</p>}
      </div>
      <ol className="border-t border-line px-5 py-4 sm:px-6">
        {["join.step1", "join.step2", "join.step3"].map((key, i) => (
          <li key={key} className="flex gap-3 py-1.5"><span className="w-4 shrink-0 font-semibold text-primary tabular-nums">{i + 1}</span>{t(key)}</li>
        ))}
      </ol>
    </section>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const { t } = useI18n();
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    toast(t("facebook.copied"));
  };
  return <Button size="sm" onClick={() => void copy()} aria-label={`${t("billing.copy")} ${label}`}><Copy className="size-3.5" aria-hidden />{t("billing.copy")}</Button>;
}

function Membership({ data }: { data: Billing }) {
  const { t, lang } = useI18n();
  const { manage } = useCan();
  const me = useMe().data;
  const client = useQueryClient();
  // The admin has just turned the package on: unlock the other pages without a reload.
  const unlocked = data.active && me?.subscriptionActive === false;
  useEffect(() => {
    if (unlocked) void client.invalidateQueries({ queryKey: ["/auth/me"] });
  }, [unlocked, client]);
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

  const name = (n: number) => t(n ? "billing.months" : "billing.trial", { months: n });
  const email = me?.email ?? "";
  const message = `${t(data.active ? "join.sayRenew" : "join.say", { name: name(months) })}${email ? `\n${t("join.account", { email })}` : ""}`;

  const copyable = (label: string, shown: string, value: string) => (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className="truncate text-xl font-bold tracking-wide tabular-nums select-all">{shown}</p>
      </div>
      <CopyButton value={value} label={label} />
    </div>
  );

  if (data.suspended)
    return (
      <div>
        <PageHeader title={t("nav.subscription")} />
        <p role="status" className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 font-semibold"><Lock className="size-6 shrink-0 text-amber-600" aria-hidden />{t("billing.suspended")}</p>
      </div>
    );

  return (
    <div>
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

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface">
          <div className="p-5 pb-4 sm:p-6 sm:pb-4">
            <h2 className="text-lg font-semibold text-[#14264a]">{t("join.pick")}</h2>
            <p className="mt-1 text-muted">{t("join.pickText")}</p>
          </div>
          <fieldset className="space-y-2.5 px-5 sm:px-6">
            <legend className="sr-only">{t("billing.choose")}</legend>
            {options.map((o) => (
              <label key={o.months} className={clsx("flex cursor-pointer items-center gap-3 rounded-lg border p-4 in-data-keyboard:focus-within:ring-2 in-data-keyboard:focus-within:ring-primary", months === o.months ? "border-primary bg-blue-50/60 ring-1 ring-primary" : "border-line hover:border-slate-300")}>
                <input type="radio" name="package" className="sr-only" checked={months === o.months} onChange={() => setMonths(o.months)} />
                <span className={clsx("flex size-5 shrink-0 items-center justify-center rounded-full border", months === o.months ? "border-primary bg-primary text-white" : "border-slate-300 bg-surface")} aria-hidden>
                  {months === o.months && <Check className="size-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-[#14264a]">{name(o.months)}</span>
                  <span className="text-xs text-muted">{t("join.days", { days: o.days })}</span>
                </span>
                <span className="text-right tabular-nums">
                  <span className="block text-xl font-semibold text-[#14264a]">
                    {o.fullPriceThb !== undefined && o.fullPriceThb > o.priceThb && <s className="mr-2 text-sm font-normal text-muted">฿{formatNumber(o.fullPriceThb, lang)}</s>}
                    ฿{formatNumber(o.priceThb, lang)}
                  </span>
                  {o.months > 1 && <span className="text-xs text-muted">{t("join.average", { amount: `฿${formatNumber(Math.round(o.priceThb / o.months), lang)}` })}</span>}
                </span>
              </label>
            ))}
          </fieldset>
          <ul className="mt-5 space-y-2 border-t border-line px-5 py-4 sm:px-6">
            {INCLUDED.map((key) => (
              <li key={key} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />{t(key)}</li>
            ))}
          </ul>
        </section>

        <AskAdmin message={message} email={email} />
      </div>

      {info.accountName && (
        <details className="group mt-5 rounded-xl border border-line bg-surface" open={pending || undefined}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-5 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <span><span className="block font-semibold text-[#14264a]">{t("join.slipTitle")}</span><span className="text-muted">{t("join.slipText")}</span></span>
            <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="grid gap-6 border-t border-line p-5 md:grid-cols-2">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {bank && <BankLogo code={bank.code} className="size-11" />}
                <div className="min-w-0">
                  {bank && <p className="text-xs text-muted">{bank[lang]}</p>}
                  <p className="font-semibold">{info.accountName}</p>
                </div>
              </div>
              {info.accountNumber && copyable(t("billing.accountNumber"), formatAccount(info.accountNumber), info.accountNumber)}
              {info.promptpayId && copyable(t("billing.promptpay"), info.promptpayId, info.promptpayId)}
              {chosen && <div className="border-t border-line pt-3">{copyable(`${t("billing.amount")} (${name(chosen.months)})`, `฿${formatNumber(chosen.priceThb, lang)}`, String(chosen.priceThb))}</div>}
              <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); setApplied(typed.trim()); }}>
                <Input className="max-w-52 uppercase" value={typed} maxLength={40} onChange={(e) => setTyped(e.target.value)} placeholder={t("billing.coupon")} aria-label={t("billing.coupon")} />
                <Button type="submit" disabled={!typed.trim()} loading={quote.isFetching}>{t("billing.couponApply")}</Button>
                {applied && quote.data && !quote.isFetching && (
                  <p role="status" className={clsx("text-sm", coupon ? "text-success" : "text-error")}>
                    {coupon ? t("billing.couponApplied", { code: coupon }) : t("billing.couponInvalid")}
                  </p>
                )}
              </form>
            </div>
            {pending ? <p className="text-warning">{t("billing.waiting")}</p> : !manage ? <p className="text-muted">{t("billing.ownerOnly")}</p> : (
              <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (slip) send.mutate(slip); }}>
                <SlipUpload file={slip} onChange={setSlip} />
                <Button type="submit" variant="primary" className="h-11 w-full" disabled={!slip} loading={send.isPending}>{t("billing.send")}</Button>
              </form>
            )}
          </div>
        </details>
      )}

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
