"use client";

import clsx from "clsx";
import { Copy, Landmark, Pencil, Plus, Trash2 } from "lucide-react";
import { Switch } from "radix-ui";
import { useState, type FormEvent } from "react";
import { BankLogo } from "@/components/ui/bank-logo";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Loader } from "@/components/ui/data";
import { Field, Input } from "@/components/ui/form";
import { Empty } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { BANKS, findBank, formatAccount } from "@/lib/banks";
import { formatDate, formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Heading, Modal, Panel, Table } from "./parts";
import type { Coupon, Package, PricingData } from "./types";

const FIELDS = ["months", "days", "priceThb"] as const;
type Draft = Record<(typeof FIELDS)[number], string>;

const useName = () => {
  const { t } = useI18n();
  return (months: number) => t(months ? "billing.months" : "billing.trial", { months });
};

/** Edits one package, or adds one when `index` is past the end. The API takes the whole set at once. */
function PackageForm({ options, index, onClose }: { options: Package[]; index: number; onClose: () => void }) {
  const { t, lang } = useI18n();
  const name = useName();
  const old = options[index];
  const [draft, setDraft] = useState<Draft>({ months: old ? String(old.months) : "", days: old ? String(old.days) : "", priceThb: old ? String(old.priceThb) : "" });
  const [ownDays, setOwnDays] = useState(!!old);
  const save = useAction((next: Package[]) => api("/admin/pricing/options", { method: "PUT", body: { options: next } }));
  const next = { months: Number(draft.months), days: Number(draft.days), priceThb: Number(draft.priceThb) };
  const others = options.filter((_, i) => i !== index).map(({ months, days, priceThb }) => ({ months, days, priceThb }));
  const whole = FIELDS.every((f) => /^\d+$/.test(draft[f])) && next.days > 0;
  const repeated = draft.months !== "" && others.some((o) => o.months === next.months);
  const same = !!old && FIELDS.every((f) => next[f] === old[f]);
  const set = (field: keyof Draft, value: string) => {
    if (field === "days") setOwnDays(true);
    const months = Number(value);
    // A new package gets its usual length filled in until the owner types another.
    const days = field === "months" && !ownDays ? { days: months > 0 ? String(months % 12 ? months * 30 : (months / 12) * 365) : "" } : {};
    setDraft({ ...draft, [field]: value, ...days });
  };
  const input = (field: keyof Draft) => <Input inputMode="numeric" required maxLength={7} pattern="[0-9]+" value={draft[field]} onChange={(e) => set(field, e.target.value)} />;
  return (
    <Modal title={old ? `${t("adm.editPackage")} ${name(old.months)}` : t("adm.addPackage")} hint={t("adm.packagesHint")} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate([...others, next], { onSuccess: onClose }); }}>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("adm.package_months")} error={repeated ? t("adm.packageRepeated") : undefined} required>{input("months")}</Field>
          <Field label={t("adm.package_days")} required>{input("days")}</Field>
          <Field label={t("adm.package_priceThb")} className="col-span-2" required>{input("priceThb")}</Field>
        </div>
        <p className="mt-3 flex min-h-5 justify-between gap-3 text-muted">
          <span>{whole && next.months > 0 && t("adm.eachMonth", { amount: formatPrice(next.priceThb / next.months, lang) })}</span>
          {old && next.priceThb !== old.priceThb && <span>{t("adm.priceBefore", { amount: formatPrice(old.priceThb, lang) })}</span>}
        </p>
        <div className="mt-5 flex items-center justify-between gap-2">
          {old && others.length > 0 ? (
            <Confirm title={t("adm.confirmRemove", { name: name(old.months) })} description={t("adm.removeHint")} onConfirm={() => save.mutate(others, { onSuccess: onClose })}>
              <Button variant="danger" disabled={save.isPending}><Trash2 className="size-4" aria-hidden />{t("adm.remove")}</Button>
            </Confirm>
          ) : <span />}
          <Button type="submit" variant="primary" className="px-6" loading={save.isPending} disabled={!whole || repeated || same}>{t("common.save")}</Button>
        </div>
      </form>
    </Modal>
  );
}

function Packages({ options }: { options: Package[] }) {
  const { t, lang } = useI18n();
  const name = useName();
  const [editing, setEditing] = useState<number | null>(null);
  const monthly = options.find((o) => o.months === 1)?.priceThb;
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-[15px] font-semibold text-[#14264a]">{t("adm.packages")}</h2><p className="text-xs text-muted">{t("adm.packagesNote")}</p></div>
        <Button disabled={options.length >= 8} onClick={() => setEditing(options.length)}><Plus className="size-4" aria-hidden />{t("adm.addPackage")}</Button>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
        {options.map((o, i) => {
          const off = monthly && o.months > 1 ? Math.round((1 - o.priceThb / o.months / monthly) * 100) : 0;
          return (
            <li key={o.months} className="flex flex-col rounded-xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(20_38_74/0.04)]">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-medium">{name(o.months)}</h3>
                <Button size="sm" className="-mt-0.5 h-8 px-2.5" aria-label={`${t("adm.editPackage")} ${name(o.months)}`} onClick={() => setEditing(i)}><Pencil className="size-3.5 text-muted" aria-hidden />{t("common.edit")}</Button>
              </div>
              <p className="mt-2 text-3xl font-semibold text-[#14264a] tabular-nums">{formatPrice(o.priceThb, lang)}</p>
              <p className={clsx("mt-1 min-h-5", off < 0 ? "text-amber-700" : "text-green-700")}>{off !== 0 && t(off > 0 ? "adm.saves" : "adm.dearer", { percent: Math.abs(off) })}</p>
              <p className="mt-3 flex flex-wrap justify-between gap-x-3 border-t border-line pt-3 text-muted">
                <span>{t("adm.packageLine", { days: o.days })}</span>
                {o.months > 1 && <span className="tabular-nums">{t("adm.eachMonth", { amount: formatPrice(o.priceThb / o.months, lang) })}</span>}
              </p>
            </li>
          );
        })}
      </ul>
      {editing !== null && <PackageForm options={options} index={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function CouponForm({ options, onClose }: { options: Package[]; onClose: () => void }) {
  const { t, lang } = useI18n();
  const name = useName();
  const [price, setPrice] = useState("");
  const add = useAction((body: { code: string; monthlyPriceThb: number; expiresAt: string | null }) => api("/admin/pricing/coupons", { method: "POST", body }));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const until = String(data.get("until"));
    add.mutate({ code: String(data.get("code")), monthlyPriceThb: Number(price), expiresAt: until ? `${until}T23:59:59+07:00` : null }, { onSuccess: onClose });
  };
  return (
    <Modal title={t("adm.addCoupon")} hint={t("adm.couponsHint")} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("billing.coupon")} required><Input name="code" required pattern="[A-Za-z0-9_\-]{3,40}" title={t("adm.couponRule")} placeholder={t("adm.couponRule")} className="uppercase placeholder:normal-case" autoComplete="off" /></Field>
        <Field label={t("adm.couponPrice")} required><Input name="price" type="number" min={0} max={1000000} step={1} required value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
        <div><Field label={t("adm.couponUntil")}><Input name="until" type="date" /></Field><p className="mt-1 text-xs text-muted">{t("adm.couponOptional")}</p></div>
        {/^\d+$/.test(price) && (
          <div className="rounded-lg bg-slate-50 px-4 py-3">
            <p className="mb-2 text-xs text-muted">{t("adm.couponPays")}</p>
            <ul className="space-y-1">
              {options.map((o) => {
                // The same rule as the API: a coupon never makes a package dearer.
                const pays = Math.min(o.priceThb, Number(price) * o.months);
                return <li key={o.months} className="flex justify-between gap-3"><span>{name(o.months)}</span><span className="tabular-nums">{pays < o.priceThb && <s className="mr-2 text-muted">{formatPrice(o.priceThb, lang)}</s>}<span className="font-medium">{formatPrice(pays, lang)}</span></span></li>;
              })}
            </ul>
          </div>
        )}
        <Button type="submit" variant="primary" className="h-11 w-full" loading={add.isPending}>{t("adm.addCoupon")}</Button>
      </form>
    </Modal>
  );
}

function Coupons({ coupons, options }: { coupons: Coupon[]; options: Package[] }) {
  const { t, lang } = useI18n();
  const [now] = useState(() => Date.now());
  const [adding, setAdding] = useState(false);
  const change = useAction((v: { id: string; active: boolean }) => api(`/admin/pricing/coupons/${v.id}`, { method: "PATCH", body: { active: v.active } }));
  const copy = async (code: string) => {
    await navigator.clipboard.writeText(code);
    toast(t("facebook.copied"));
  };
  return (
    <Panel title={t("adm.coupons")} hint={t("adm.couponsHint")} actions={<Button onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />{t("adm.addCoupon")}</Button>}>
      {!coupons.length ? <Empty title={t("adm.noCoupons")} /> : (
        <Table head={[{ key: "billing.coupon" }, { key: "adm.perMonth", right: true }, { key: "adm.couponUsed", right: true }, { key: "adm.couponOn", right: true }]}>
          {coupons.map((c) => {
            const over = !!c.expiresAt && Date.parse(c.expiresAt) < now;
            const off = over || !c.active;
            return (
              <tr key={c.id}>
                <td>
                  <span className={clsx("flex items-center gap-1 font-semibold [overflow-wrap:anywhere]", off ? "text-muted" : "text-[#14264a]")}>{c.code}
                    <button type="button" onClick={() => void copy(c.code)} aria-label={`${t("billing.copy")} ${c.code}`} className="rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-text"><Copy className="size-3.5" aria-hidden /></button>
                  </span>
                  <p className="text-xs text-muted">{over ? t("adm.couponOver") : c.expiresAt ? t("adm.untilDate", { date: formatDate(c.expiresAt, lang, false) }) : t("adm.noEnd")}</p>
                </td>
                <td className={clsx("text-right tabular-nums", off && "text-muted")}>{formatPrice(c.monthlyPriceThb, lang)}</td>
                <td className={clsx("text-right tabular-nums", !c.used && "text-slate-400")}>{c.used}</td>
                <td className="text-right">
                  <Switch.Root checked={c.active} disabled={change.isPending} onCheckedChange={(active) => change.mutate({ id: c.id, active })} aria-label={t("adm.couponSwitch", { code: c.code })}
                    className="relative inline-flex h-6 w-11 items-center rounded-full bg-slate-300 align-middle transition-colors disabled:opacity-60 data-[state=checked]:bg-primary">
                    <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-[22px]" />
                  </Switch.Root>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {adding && <CouponForm options={options} onClose={() => setAdding(false)} />}
    </Panel>
  );
}

function ReceivingForm({ info, onClose }: { info: PricingData["paymentInfo"]; onClose: () => void }) {
  const { t, lang } = useI18n();
  const save = useAction((body: Record<string, FormDataEntryValue>) => api("/admin/payment-info", { method: "PUT", body }));
  return (
    <Modal title={t("adm.setReceiving")} hint={t("adm.receivingHint")} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(Object.fromEntries(new FormData(e.currentTarget)), { onSuccess: onClose }); }}>
        <Field label={t("billing.bank")}>
          <Select name="bankCode" defaultValue={info.bankCode ?? ""} options={[{ value: "", label: "—" }, ...BANKS.map((b) => ({ value: b.code, label: b[lang], icon: <BankLogo code={b.code} className="size-5 rounded" /> }))]} />
        </Field>
        <Field label={t("billing.accountName")} required><Input name="accountName" required maxLength={120} defaultValue={info.accountName ?? ""} /></Field>
        <Field label={t("billing.accountNumber")}><Input name="accountNumber" inputMode="numeric" maxLength={30} defaultValue={info.accountNumber ?? ""} /></Field>
        <Field label={t("billing.promptpay")}><Input name="promptpayId" inputMode="numeric" maxLength={20} defaultValue={info.promptpayId ?? ""} /></Field>
        <Button type="submit" variant="primary" className="h-11 w-full" loading={save.isPending}>{t("common.save")}</Button>
      </form>
    </Modal>
  );
}

function Receiving({ info }: { info: PricingData["paymentInfo"] }) {
  const { t, lang } = useI18n();
  const [editing, setEditing] = useState(false);
  const bank = findBank(info.bankCode);
  const known = !!(info.accountNumber || info.promptpayId);
  const lines = [[t("billing.accountName"), info.accountName], [t("billing.accountNumber"), info.accountNumber && formatAccount(info.accountNumber)], [t("billing.promptpay"), info.promptpayId]];
  return (
    <Panel title={t("adm.receiving")} hint={t("adm.receivingHint")} actions={known && <Button onClick={() => setEditing(true)} aria-label={t("adm.setReceiving")}><Pencil className="size-3.5 text-muted" aria-hidden />{t("common.edit")}</Button>}>
      {known ? (
        <div className="border-t border-line p-5">
          {bank && <p className="mb-4 flex items-center gap-3 font-medium"><BankLogo code={bank.code} className="size-10" />{bank[lang]}</p>}
          <dl className="space-y-3">
            {lines.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="text-base font-medium text-[#14264a] tabular-nums [overflow-wrap:anywhere]">{value}</dd></div>)}
          </dl>
        </div>
      ) : (
        <div className="flex flex-col items-center border-t border-line px-5 py-8 text-center">
          <Landmark className="size-7 text-slate-400" strokeWidth={1.5} aria-hidden />
          <p className="mt-3 font-medium">{t("adm.noReceiving")}</p><p className="mt-0.5 text-muted">{t("adm.noReceivingHint")}</p>
          <Button variant="primary" className="mt-4" onClick={() => setEditing(true)}>{t("adm.setReceiving")}</Button>
        </div>
      )}
      {editing && <ReceivingForm info={info} onClose={() => setEditing(false)} />}
    </Panel>
  );
}

export function Pricing() {
  const { t } = useI18n();
  return (
    <>
      <Heading title={t("adm.nav_pricing")} hint={t("adm.pricingHint")} />
      <Loader<PricingData> path="/admin/pricing">
        {({ options, coupons, paymentInfo }) => (
          <div className="space-y-6">
            <Packages options={options} />
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
              <Coupons coupons={coupons} options={options} />
              <Receiving info={paymentInfo} />
            </div>
          </div>
        )}
      </Loader>
    </>
  );
}
