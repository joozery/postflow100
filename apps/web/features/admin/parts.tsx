"use client";

import clsx from "clsx";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import type { CustomerRow } from "./types";

export function Heading({ title, hint, actions }: { title: ReactNode; hint?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold text-[#14264a]">{title}</h1>
        {hint && <p className="mt-1 text-muted">{hint}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Panel({ title, hint, actions, className, children }: { title?: ReactNode; hint?: ReactNode; actions?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={clsx("min-w-0 overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgb(20_38_74/0.04)]", className)}>
      {title && (
        <header className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[#14264a]">{title}</h2>
            {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
          </div>
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

/** Plain rows go in; spacing and lines are set here once for every table of the back office. */
export function Table({ head, children }: { head: { key: string; right?: boolean; wide?: boolean }[]; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left [&_td]:border-t [&_td]:border-line [&_td]:px-3 [&_td]:py-3 [&_td]:align-middle [&_td:first-child]:pl-5 [&_td:last-child]:pr-5 [&_th:first-child]:pl-5 [&_th:last-child]:pr-5 [&_tbody_tr:hover]:bg-slate-50/60">
        <thead><tr>{head.map(({ key, right, wide }) => <th key={key} className={clsx("px-3 py-2.5 text-xs font-medium whitespace-nowrap text-muted", right && "text-right", wide && "max-sm:hidden")}>{t(key)}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** A small form over the page. Render it only while it is open. */
export function Modal({ title, hint, onClose, children }: { title: ReactNode; hint?: ReactNode; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-900/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed top-1/2 left-1/2 z-50 max-h-[92vh] w-[min(94vw,28rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl bg-surface shadow-xl">
          <header className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
            <div className="min-w-0"><Dialog.Title className="text-lg font-semibold text-[#14264a]">{title}</Dialog.Title>{hint && <p className="mt-0.5 text-muted">{hint}</p>}</div>
            <Dialog.Close className="-mt-1 -mr-2 rounded-lg p-2 text-muted hover:bg-slate-100" aria-label={t("adm.closeSlip")}><X className="size-5" aria-hidden /></Dialog.Close>
          </header>
          <div className="px-6 pb-6">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** A few figures in one strip. */
export function Figures({ items }: { items: { label: string; value: ReactNode; note?: ReactNode }[] }) {
  return (
    <dl className={clsx("grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line shadow-[0_1px_2px_rgb(20_38_74/0.04)]", items.length === 3 ? "sm:grid-cols-3 [&>div:last-child]:max-sm:col-span-2" : "lg:grid-cols-4")}>
      {items.map((item) => (
        <div key={item.label} className="bg-surface px-5 py-4">
          <dt className="text-muted">{item.label}</dt>
          <dd className="mt-1.5 text-2xl font-semibold text-[#14264a] xl:text-[28px]">{item.value}</dd>
          {item.note && <dd className="mt-1 text-xs text-muted">{item.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export const TONE = { green: "bg-green-600", amber: "bg-amber-500", red: "bg-red-600", blue: "bg-blue-600", grey: "bg-slate-400" };

export function Dot({ tone, children }: { tone: keyof typeof TONE; children: ReactNode }) {
  return <span className="inline-flex items-center gap-2 whitespace-nowrap"><span className={clsx("size-2 shrink-0 rounded-full", TONE[tone])} aria-hidden />{children}</span>;
}

export const STATE = { active: "green", expiring: "amber", expired: "red", unpaid: "grey", suspended: "grey" } as const;
const STATUS: Record<string, keyof typeof TONE> = {
  success: "green", approved: "green", connected: "green", failed: "red", rejected: "red", error: "red",
  verification_required: "amber", pending: "amber", scheduled: "grey", queued: "grey", cancelled: "grey", disconnected: "grey",
};

export function StateDot({ customer }: { customer: Pick<CustomerRow, "state"> }) {
  const { t } = useI18n();
  return <Dot tone={STATE[customer.state]}>{t(`adm.state_${customer.state}`)}</Dot>;
}

export function StatusDot({ status }: { status: string }) {
  const { t } = useI18n();
  return <Dot tone={STATUS[status] ?? "blue"}>{t(`status.${status}`)}</Dot>;
}

export function Avatar({ name, large }: { name: string; large?: boolean }) {
  // A Thai name may start with a vowel that cannot stand alone; take the first consonant.
  const letter = (name.match(/[A-Za-z0-9ก-ฮ]/)?.[0] ?? "?").toUpperCase();
  return <span aria-hidden className={clsx("flex shrink-0 items-center justify-center rounded-lg bg-blue-50 font-semibold text-blue-800", large ? "size-14 text-2xl" : "size-9")}>{letter}</span>;
}

export function CustomerCell({ customer, wholeRow }: { customer: CustomerRow; wholeRow?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="flex min-w-52 items-center gap-3">
      <Avatar name={customer.name} />
      <div className="min-w-0">
        <p className="flex items-center gap-2"><CustomerLink id={customer.id} name={customer.name} className={wholeRow ? "after:absolute after:inset-0" : undefined} />{customer.isAdmin && <span className="rounded bg-[#14264a] px-1.5 text-[11px] text-white">{t("adm.isAdmin")}</span>}</p>
        <p className="truncate text-xs text-muted">{customer.ownerEmail}</p>
      </div>
    </div>
  );
}

export function CustomerLink({ id, name, className }: { id: string; name: string; className?: string }) {
  return <Link href={`/admin/customers/${id}`} className={clsx("font-medium text-[#14264a] hover:text-primary hover:underline", className)}>{name || "—"}</Link>;
}

/** One choice out of a few, with how many there are of each. */
export function Tabs<T extends string>({ value, options, onChange, label }: {
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex max-w-full gap-0.5 overflow-x-auto rounded-lg bg-slate-100 p-1">
      {options.map((o) => (
        <button
          key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={clsx("h-8 shrink-0 rounded-md px-3 font-medium whitespace-nowrap", value === o.value ? "bg-surface text-[#14264a] shadow-sm" : "text-slate-600 hover:text-slate-900")}
        >
          {o.label}{!!o.count && <span className="ml-1.5 font-normal text-muted tabular-nums">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, label, className }: { value: string; onChange: (value: string) => void; label: string; className?: string }) {
  return (
    <div className={clsx("relative w-full sm:w-72", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input type="search" name="q" autoComplete="off" className="h-10 w-full rounded-lg border border-line bg-surface pr-3 pl-9 placeholder:text-muted" maxLength={100} placeholder={label} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
