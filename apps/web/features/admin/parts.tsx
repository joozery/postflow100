"use client";

import clsx from "clsx";
import { Search } from "lucide-react";
import Link from "next/link";
import { Input } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n";
import type { CustomerRow, State } from "./types";

const TONE: Record<State, string> = {
  active: "border-green-200 bg-green-50 text-green-700",
  expiring: "border-amber-200 bg-amber-50 text-amber-800",
  expired: "border-red-200 bg-red-50 text-red-700",
  unpaid: "border-line bg-slate-50 text-slate-600",
  suspended: "border-slate-300 bg-slate-200 text-slate-700",
};

export function StateBadge({ customer }: { customer: Pick<CustomerRow, "state" | "isAdmin"> }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className={clsx("rounded border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", TONE[customer.state])}>{t(`adm.state_${customer.state}`)}</span>
      {customer.isAdmin && <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-primary">{t("adm.isAdmin")}</span>}
    </span>
  );
}

export function CustomerLink({ id, name }: { id: string; name: string }) {
  return <Link href={`/admin/customers/${id}`} className="font-medium hover:text-primary hover:underline">{name || "—"}</Link>;
}

/** One choice out of a few, with how many there are of each. */
export function Tabs<T extends string>({ value, options, onChange, label }: {
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex max-w-full gap-1 overflow-x-auto">
      {options.map((o) => (
        <button
          key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={clsx("h-9 shrink-0 rounded-md px-3 font-medium whitespace-nowrap", value === o.value ? "bg-blue-50 text-primary" : "text-slate-600 hover:bg-slate-100")}
        >
          {o.label}{o.count !== undefined && <span className="ml-1.5 font-normal tabular-nums opacity-70">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <div className="relative w-full sm:w-72">
      <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted" aria-hidden />
      <Input type="search" className="pl-8" maxLength={100} placeholder={label} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
