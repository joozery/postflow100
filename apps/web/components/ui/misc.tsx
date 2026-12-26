"use client";

import clsx from "clsx";
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import { Checkbox as Box, Progress as Bar } from "radix-ui";
import { Check, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { Button } from "./button";

export function Card({ title, actions, className, children }: { title?: ReactNode; actions?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={clsx("min-w-0 rounded-lg border border-line bg-surface", className)}>
      {(title || actions) && (
        <header className="flex min-h-11 items-center justify-between gap-2 border-b border-line px-4 py-1.5">
          <h2 className="font-semibold">{title}</h2>
          <div className="flex items-center gap-2">{actions}</div>
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold">{title}</h1>
        {description && <p className="text-muted">{description}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="loading" className="space-y-2 p-4">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-7 animate-pulse rounded bg-slate-100" />
      ))}
    </div>
  );
}

export function Empty({ title, action }: { title?: string; action?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center text-muted">
      <Inbox className="size-6" aria-hidden />
      <p>{title ?? t("common.empty")}</p>
      {action}
    </div>
  );
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <AlertTriangle className="size-6 text-error" aria-hidden />
      <p>{error instanceof Error ? error.message : t("error.INTERNAL_ERROR")}</p>
      {retry && <Button size="sm" onClick={retry}>{t("common.retry")}</Button>}
    </div>
  );
}

export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <Bar.Root value={value} aria-label={label} className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <Bar.Indicator className="h-full bg-primary" style={{ width: `${value}%` }} />
    </Bar.Root>
  );
}

export function Checkbox({ checked, onChange, label }: { checked: boolean | "indeterminate"; onChange: (value: boolean) => void; label: string }) {
  return (
    <Box.Root
      checked={checked}
      onCheckedChange={(v) => onChange(v === true)}
      aria-label={label}
      className="flex size-4 shrink-0 items-center justify-center rounded border border-slate-300 bg-surface data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-white data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-white"
    >
      <Box.Indicator>{checked === "indeterminate" ? <Minus className="size-3" /> : <Check className="size-3" />}</Box.Indicator>
    </Box.Root>
  );
}

export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const { t } = useI18n();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between border-t border-line px-4 py-2 text-xs text-muted">
      <span>{t("common.total", { total })}</span>
      <div className="flex items-center gap-2">
        <Button size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={t("common.previous")}>
          <ChevronLeft className="size-4" />
        </Button>
        <span>{page} / {pages}</span>
        <Button size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={t("common.next")}>
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}

const tones: Record<string, string> = {
  approved: "bg-green-50 text-green-700 border-green-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  success: "bg-green-50 text-green-700 border-green-200",
  connected: "bg-green-50 text-green-700 border-green-200",
  active: "bg-green-50 text-green-700 border-green-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  error: "bg-red-50 text-red-700 border-red-200",
  verification_required: "bg-amber-50 text-amber-800 border-amber-200",
  scheduled: "bg-slate-50 text-slate-700 border-line",
  queued: "bg-slate-50 text-slate-700 border-line",
  draft: "bg-slate-50 text-slate-700 border-line",
  archived: "bg-slate-50 text-slate-500 border-line",
  cancelled: "bg-slate-50 text-slate-500 border-line",
  pending: "bg-slate-50 text-slate-700 border-line",
};

export function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  return (
    <span className={clsx("inline-block rounded border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", tones[status] ?? "bg-blue-50 text-blue-700 border-blue-200")}>
      {t(`status.${status}`)}
    </span>
  );
}

export function DemoBadge() {
  const { t } = useI18n();
  return <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">{t("common.demo")}</span>;
}

export const table = {
  wrap: "overflow-x-auto",
  table: "w-full text-left",
  th: "border-b border-line bg-slate-50 px-2 py-2 text-xs font-medium whitespace-nowrap text-muted",
  td: "border-b border-line px-2 py-2 align-middle",
};
