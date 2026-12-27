"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BankLogo } from "@/components/ui/bank-logo";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Loader } from "@/components/ui/data";
import { Field, Input } from "@/components/ui/form";
import { Empty } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { BANKS } from "@/lib/banks";
import { formatDate, formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Dot, Heading, Panel, Table } from "./parts";
import type { Coupon, Package, PricingData } from "./types";

type Draft = Record<keyof Package, string>;
const FIELDS = ["months", "days", "priceThb"] as const;

function Packages({ options }: { options: Package[] }) {
  const { t, lang } = useI18n();
  const [rows, setRows] = useState<Draft[]>(() => options.map((o) => ({ months: String(o.months), days: String(o.days), priceThb: String(o.priceThb) })));
  const save = useAction((next: Package[]) => api("/admin/pricing/options", { method: "PUT", body: { options: next } }));
  const parsed = rows.map((r) => ({ months: Number(r.months), days: Number(r.days), priceThb: Number(r.priceThb) }));
  const whole = rows.every((r) => FIELDS.every((f) => /^\d+$/.test(r[f]))) && parsed.every((p) => p.days > 0);
  const repeated = new Set(parsed.map((p) => p.months)).size !== parsed.length;
  const changed = JSON.stringify(parsed) !== JSON.stringify(options.map(({ months, days, priceThb }) => ({ months, days, priceThb })));
  return (
    <Panel title={t("adm.packages")} hint={t("adm.packagesHint")}>
      <div className="px-5 pb-5">
        <div className="grid grid-cols-[1fr_1fr_1.2fr_2.25rem] sm:grid-cols-[1fr_1fr_1.2fr_6rem_2.25rem] items-center gap-2">
          {FIELDS.map((f) => <span key={f} className="text-xs font-medium text-slate-700">{t(`adm.package_${f}`)}</span>)}<span className="text-right text-xs font-medium text-slate-700 max-sm:hidden">{t("adm.perMonth")}</span><span />
          {rows.map((row, i) => (
            <div key={i} className="contents">
              {FIELDS.map((f) => (
                <Input key={f} inputMode="numeric" value={row[f]} maxLength={7} aria-label={`${t(`adm.package_${f}`)} ${i + 1}`} aria-invalid={!/^\d+$/.test(row[f])} onChange={(e) => setRows(rows.map((r, n) => (n === i ? { ...r, [f]: e.target.value } : r)))} />
              ))}
              <span className="text-right text-muted tabular-nums max-sm:hidden">{Number(row.months) > 0 && Number(row.priceThb) > 0 ? formatPrice(Number(row.priceThb) / Number(row.months), lang) : "—"}</span>
              <Button variant="ghost" className="w-9 px-0 text-muted hover:text-error" disabled={rows.length === 1} aria-label={`${t("adm.remove")} ${i + 1}`} onClick={() => setRows(rows.filter((_, n) => n !== i))}><Trash2 className="size-4" aria-hidden /></Button>
            </div>
          ))}
        </div>
        {repeated && <p role="alert" className="mt-2 text-xs text-error">{t("adm.packageRepeated")}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button disabled={rows.length >= 8} onClick={() => setRows([...rows, { months: "", days: "", priceThb: "" }])}><Plus className="size-4" aria-hidden />{t("adm.addPackage")}</Button>
          <Confirm title={t("adm.confirmPrices")} description={parsed.map((p) => `${t(p.months ? "billing.months" : "billing.trial", { months: p.months })} ${formatPrice(p.priceThb, lang)}`).join(" · ")} onConfirm={() => save.mutate(parsed)}>
            <Button variant="primary" loading={save.isPending} disabled={!whole || repeated || !changed}>{t("common.save")}</Button>
          </Confirm>
        </div>
      </div>
    </Panel>
  );
}

function Coupons({ coupons }: { coupons: Coupon[] }) {
  const { t, lang } = useI18n();
  const [now] = useState(() => Date.now());
  const add = useAction((body: { code: string; monthlyPriceThb: number; expiresAt: string | null }) => api("/admin/pricing/coupons", { method: "POST", body }));
  const change = useAction((v: { id: string; active: boolean }) => api(`/admin/pricing/coupons/${v.id}`, { method: "PATCH", body: { active: v.active } }));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const until = String(data.get("until"));
    add.mutate({ code: String(data.get("code")), monthlyPriceThb: Number(data.get("price")), expiresAt: until ? `${until}T23:59:59+07:00` : null }, { onSuccess: () => form.reset() });
  };
  return (
    <Panel title={t("adm.coupons")} hint={t("adm.couponsHint")}>
      <form onSubmit={submit} className="grid gap-3 px-5 pb-5 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
        <Field label={t("billing.coupon")} required><Input name="code" required pattern="[A-Za-z0-9_\-]{3,40}" title={t("adm.couponRule")} className="uppercase" autoComplete="off" /></Field>
        <Field label={t("adm.couponPrice")} required><Input name="price" type="number" min={0} max={1000000} step={1} required /></Field>
        <Field label={t("adm.couponUntil")}><Input name="until" type="date" /></Field>
        <Button type="submit" variant="primary" loading={add.isPending}><Plus className="size-4" aria-hidden />{t("adm.addCoupon")}</Button>
      </form>
      {!coupons.length ? <Empty title={t("adm.noCoupons")} /> : (
        <Table head={[{ key: "billing.coupon" }, { key: "adm.couponPrice", right: true }, { key: "adm.couponUntil" }, { key: "adm.couponUsed", right: true }, { key: "common.status" }, { key: "adm.manage", right: true }]}>
          {coupons.map((c) => {
            const over = !!c.expiresAt && Date.parse(c.expiresAt) < now;
            return (
              <tr key={c.id}>
                <td className="font-mono font-semibold">{c.code}</td>
                <td className="text-right tabular-nums">{formatPrice(c.monthlyPriceThb, lang)}</td>
                <td className="whitespace-nowrap">{c.expiresAt ? formatDate(c.expiresAt, lang, false) : t("adm.noEnd")}</td>
                <td className="text-right tabular-nums">{c.used}</td>
                <td><Dot tone={c.active && !over ? "green" : "grey"}>{t(over ? "adm.couponOver" : c.active ? "adm.couponOn" : "adm.couponOff")}</Dot></td>
                <td className="text-right"><Button size="sm" disabled={change.isPending} onClick={() => change.mutate({ id: c.id, active: !c.active })}>{t(c.active ? "adm.turnOff" : "adm.turnOn")}</Button></td>
              </tr>
            );
          })}
        </Table>
      )}
    </Panel>
  );
}

function Receiving({ info }: { info: PricingData["paymentInfo"] }) {
  const { t, lang } = useI18n();
  const save = useAction((body: Record<string, FormDataEntryValue>) => api("/admin/payment-info", { method: "PUT", body }));
  return (
    <Panel title={t("adm.receiving")} hint={t("adm.receivingHint")}>
      <form className="grid gap-3 px-5 pb-5" onSubmit={(e) => { e.preventDefault(); save.mutate(Object.fromEntries(new FormData(e.currentTarget))); }}>
        <Field label={t("billing.bank")}>
          <Select name="bankCode" defaultValue={info.bankCode ?? ""} options={[{ value: "", label: "—" }, ...BANKS.map((b) => ({ value: b.code, label: b[lang], icon: <BankLogo code={b.code} className="size-5 rounded" /> }))]} />
        </Field>
        <Field label={t("billing.accountName")} required><Input name="accountName" required maxLength={120} defaultValue={info.accountName ?? ""} /></Field>
        <Field label={t("billing.accountNumber")}><Input name="accountNumber" maxLength={30} defaultValue={info.accountNumber ?? ""} /></Field>
        <Field label={t("billing.promptpay")}><Input name="promptpayId" maxLength={20} defaultValue={info.promptpayId ?? ""} /></Field>
        <div><Button type="submit" variant="primary" loading={save.isPending}>{t("common.save")}</Button></div>
      </form>
    </Panel>
  );
}

export function Pricing() {
  const { t } = useI18n();
  return (
    <>
      <Heading title={t("adm.nav_pricing")} hint={t("adm.pricingHint")} />
      <Loader<PricingData> path="/admin/pricing">
        {(data) => (
          <div className="space-y-5">
            <div className="grid items-start gap-5 xl:grid-cols-2">
              <Packages key={JSON.stringify(data.options)} options={data.options} />
              <Receiving info={data.paymentInfo} />
            </div>
            <Coupons coupons={data.coupons} />
          </div>
        )}
      </Loader>
    </>
  );
}
