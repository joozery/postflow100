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
import { Heading, Modal, Panel, Tabs } from "./parts";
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

function Packages({ options, sold }: Pick<PricingData, "options" | "sold">) {
  const { t, lang } = useI18n();
  const name = useName();
  const [editing, setEditing] = useState<number | null>(null);
  const monthly = options.find((o) => o.months === 1)?.priceThb;
  return (
    <Panel title={t("adm.packages")} hint={t("adm.packagesNote")} actions={<Button disabled={options.length >= 8} onClick={() => setEditing(options.length)}><Plus className="size-4" aria-hidden />{t("adm.addPackage")}</Button>}>
      {/* The lines hang one pixel over the panel, so any number of packages wraps without a stray edge. */}
      <ul className="-mr-px -mb-px flex flex-wrap border-t border-line">
        {options.map((o, i) => {
          const off = monthly && o.months > 1 ? Math.round((1 - o.priceThb / o.months / monthly) * 100) : 0;
          const facts = [
            [t("adm.average"), o.months > 0 ? formatPrice(o.priceThb / o.months, lang) : "—"],
            [t("adm.duration"), t("adm.dayCount", { days: o.days })],
            [t("adm.sold"), t("adm.times", { count: sold[o.months] ?? 0 })],
          ];
          return (
            <li key={o.months} className="flex min-w-0 flex-[1_1_16rem] flex-col border-r border-b border-line p-5">
              <div className="flex h-8 items-center justify-between gap-2">
                <h3 className="font-medium text-[#14264a]">{name(o.months)}</h3>
                <button type="button" aria-label={`${t("adm.editPackage")} ${name(o.months)}`} onClick={() => setEditing(i)} className="-mr-2 flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-muted hover:bg-slate-100 hover:text-text"><Pencil className="size-3.5" aria-hidden />{t("common.edit")}</button>
              </div>
              <p className="mt-2 text-[32px] leading-tight font-semibold text-[#14264a] tabular-nums">{formatPrice(o.priceThb, lang)}</p>
              <p className="mt-1.5 h-6">{off !== 0 && <span className={clsx("rounded-md px-1.5 py-0.5 text-xs font-medium", off > 0 ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-800")}>{t(off > 0 ? "adm.saves" : "adm.dearer", { percent: Math.abs(off) })}</span>}</p>
              <dl className="mt-4 space-y-2">
                {facts.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-muted">{label}</dt><dd className="font-medium tabular-nums">{value}</dd></div>)}
              </dl>
            </li>
          );
        })}
      </ul>
      {editing !== null && <PackageForm options={options} index={editing} onClose={() => setEditing(null)} />}
    </Panel>
  );
}

/** The same rule as the API: a coupon never makes a package dearer. */
const withCoupon = (o: Package, monthlyPrice: number) => Math.min(o.priceThb, monthlyPrice * o.months);

function CopyButton({ value, label }: { value: string; label: string }) {
  const { t } = useI18n();
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    toast(t("facebook.copied"));
  };
  return <button type="button" onClick={() => void copy()} aria-label={`${t("billing.copy")} ${label}`} className="rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-text"><Copy className="size-3.5" aria-hidden /></button>;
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
              {options.filter((o) => o.months > 0).map((o) => {
                const pays = withCoupon(o, Number(price));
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
  const name = useName();
  const [show, setShow] = useState<"usable" | "off">("usable");
  const change = useAction((v: { id: string; active: boolean }) => api(`/admin/pricing/coupons/${v.id}`, { method: "PATCH", body: { active: v.active } }));
  const over = (c: Coupon) => !!c.expiresAt && Date.parse(c.expiresAt) < now;
  const usable = coupons.filter((c) => c.active && !over(c));
  const off = coupons.filter((c) => !usable.includes(c));
  const shown = show === "usable" ? usable : off;
  const paid = options.filter((o) => o.months > 0);
  return (
    <Panel title={t("adm.coupons")} hint={t("adm.couponsNote")} actions={<Button onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />{t("adm.addCoupon")}</Button>}>
      {off.length > 0 && (
        <div className="flex px-5 pb-3">
          <Tabs label={t("adm.coupons")} value={show} onChange={setShow} options={[{ value: "usable", label: t("adm.couponsUsable"), count: usable.length }, { value: "off", label: t("adm.couponsOff"), count: off.length }]} />
        </div>
      )}
      {!shown.length ? <div className="border-t border-line"><Empty title={t(coupons.length ? "adm.noneHere" : "adm.noCoupons")} /></div> : (
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full text-left [&_td]:border-t [&_td]:border-line [&_td]:px-4 [&_td]:py-3.5 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-xs [&_th]:font-medium [&_th]:whitespace-nowrap [&_th]:text-muted [&_tr>*:first-child]:pl-5 [&_tr>*:last-child]:pr-5">
            <thead className="bg-slate-50/70">
              <tr>
                <th>{t("billing.coupon")}</th>
                {/* A phone has room for the first price only; the switch must stay in reach. */}
                {paid.map((o, i) => <th key={o.months} className={clsx("text-right", i > 0 && "max-sm:hidden")}>{name(o.months)}</th>)}
                <th className="text-right max-sm:hidden">{t("adm.couponUsed")}</th>
                <th className="text-right">{t("adm.couponOn")}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id}>
                  <td>
                    <span className="flex items-center gap-1 font-semibold text-[#14264a]">{c.code}<CopyButton value={c.code} label={c.code} /></span>
                    <p className={clsx("text-xs whitespace-nowrap", over(c) ? "text-red-700" : "text-muted")}>{over(c) ? t("adm.couponOver") : c.expiresAt ? t("adm.untilDate", { date: formatDate(c.expiresAt, lang, false) }) : t("adm.noEnd")}</p>
                  </td>
                  {paid.map((o, i) => {
                    const pays = withCoupon(o, c.monthlyPriceThb);
                    return (
                      <td key={o.months} className={clsx("text-right whitespace-nowrap tabular-nums", i > 0 && "max-sm:hidden")}>
                        {pays < o.priceThb ? <><span className="font-medium">{formatPrice(pays, lang)}</span><p className="text-xs text-green-800">{t("adm.lessBy", { amount: formatPrice(o.priceThb - pays, lang) })}</p></> : <span className="text-xs text-muted">{t("adm.noDiscount")}</span>}
                      </td>
                    );
                  })}
                  <td className="text-right whitespace-nowrap text-muted tabular-nums max-sm:hidden">{t("adm.times", { count: c.used })}</td>
                  <td className="text-right">
                    <Switch.Root checked={c.active} disabled={change.isPending} onCheckedChange={(active) => change.mutate({ id: c.id, active })} aria-label={t("adm.couponSwitch", { code: c.code })}
                      className="relative inline-flex h-6 w-11 items-center rounded-full bg-slate-300 align-middle transition-colors disabled:opacity-60 data-[state=checked]:bg-primary">
                      <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-[22px]" />
                    </Switch.Root>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
  const numbers = [[t("billing.accountNumber"), info.accountNumber, info.accountNumber && formatAccount(info.accountNumber)], [t("billing.promptpay"), info.promptpayId, info.promptpayId]];
  return (
    <Panel title={t("adm.receiving")} hint={t("adm.receivingHint")} actions={known && <Button onClick={() => setEditing(true)} aria-label={t("adm.setReceiving")}><Pencil className="size-3.5 text-muted" aria-hidden />{t("common.edit")}</Button>}>
      {known ? (
        <div className="border-t border-line">
          <div className="flex items-center gap-3 px-5 py-4">
            {bank ? <BankLogo code={bank.code} className="size-11" /> : <Landmark className="size-6 shrink-0 text-muted" aria-hidden />}
            <div className="min-w-0"><p className="font-medium text-[#14264a] [overflow-wrap:anywhere]">{info.accountName}</p>{bank && <p className="text-muted">{bank[lang]}</p>}</div>
          </div>
          <dl>
            {numbers.filter(([, value]) => value).map(([label, value, text]) => (
              <div key={label} className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
                <div className="min-w-0"><dt className="text-xs text-muted">{label}</dt><dd className="text-lg font-semibold text-[#14264a] tabular-nums [overflow-wrap:anywhere]">{text}</dd></div>
                <CopyButton value={value!} label={label!} />
              </div>
            ))}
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
        {({ options, sold, coupons, paymentInfo }) => (
          <div className="space-y-5">
            <Packages options={options} sold={sold} />
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
              <Coupons coupons={coupons} options={options} />
              <Receiving info={paymentInfo} />
            </div>
          </div>
        )}
      </Loader>
    </>
  );
}
