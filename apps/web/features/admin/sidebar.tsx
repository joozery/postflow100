"use client";

import clsx from "clsx";
import { ArrowLeft, ChevronsLeft, ChevronsRight, Globe, History, LayoutDashboard, ListOrdered, ReceiptText, Tags, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tooltip } from "radix-ui";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { useGet } from "@/hooks/use-api";
import { useI18n } from "@/lib/i18n";
import type { OverviewData } from "./types";

/** `count` names the figure from the overview that is waiting behind the entry. */
const NAV = [
  { title: null, items: [{ href: "/admin", key: "overview", icon: LayoutDashboard, count: null }] },
  { title: "adm.group_business", items: [
    { href: "/admin/customers", key: "customers", icon: Users, count: "expiring" },
    { href: "/admin/payments", key: "payments", icon: ReceiptText, count: "payments" },
    { href: "/admin/pricing", key: "pricing", icon: Tags, count: null },
  ] },
  { title: "adm.group_system", items: [
    { href: "/admin/jobs", key: "jobs", icon: ListOrdered, count: "failedJobs" },
    { href: "/admin/websites", key: "websites", icon: Globe, count: "accounts" },
    { href: "/admin/activity", key: "activity", icon: History, count: null },
  ] },
] as const;

function Tip({ text, children }: { text: string | null; children: ReactNode }) {
  if (!text) return children;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="right" sideOffset={10} className="z-50 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg">{text}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

const row = "relative flex h-11 items-center rounded-lg outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary";
const idle = "text-slate-700 hover:bg-slate-100";

export function AdminSidebar({ collapsed = false, onToggle, onNavigate }: { collapsed?: boolean; onToggle?: () => void; onNavigate?: () => void }) {
  const { t } = useI18n();
  const path = usePathname();
  const attention = useGet<OverviewData>("/admin/overview", { refetch: 60_000 }).data?.attention;
  const shape = collapsed ? "justify-center" : "gap-3 px-3";
  const Toggle = collapsed ? ChevronsRight : ChevronsLeft;
  const toggleText = t(collapsed ? "adm.expand" : "adm.collapse");
  return (
    <Tooltip.Provider delayDuration={150}>
      <div className="flex h-full flex-col border-r border-line bg-surface">
        <Link href="/admin" onClick={onNavigate} className={clsx("flex h-16 shrink-0 items-center", collapsed ? "justify-center" : "justify-between px-5")}>
          {collapsed ? <Brand collapsed /> : <span className="w-28"><Brand /></span>}
          {!collapsed && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{t("adm.badge")}</span>}
        </Link>
        <nav aria-label={t("adm.badge")} className="min-h-0 flex-1 overflow-y-auto px-3 py-2 [scrollbar-color:#cbd5e1_transparent] [scrollbar-width:thin]">
          {NAV.map(({ title, items }) => (
            <div key={title ?? ""} className={clsx(title && (collapsed ? "mt-3 border-t border-line pt-3" : "mt-6"))}>
              {title && <p className={collapsed ? "sr-only" : "mb-1.5 px-3 text-xs text-muted"}>{t(title)}</p>}
              <ul className="space-y-1">
                {items.map(({ href, key, icon: Icon, count }) => {
                  const current = href === "/admin" ? path === href : path.startsWith(href);
                  const waiting = (count && attention?.[count]) || 0;
                  const name = t(`adm.nav_${key}`);
                  const why = count && waiting ? `${t(`adm.todo_${count}`)} ${waiting}` : null;
                  // A slip is the one thing only the owner can clear, so it alone is in amber.
                  const urgent = count === "payments";
                  return (
                    <li key={href}>
                      <Tip text={collapsed ? [name, why].filter(Boolean).join(" · ") : why}>
                        <Link href={href} onClick={onNavigate} aria-current={current ? "page" : undefined}
                          aria-label={why ? `${name}, ${why}` : name}
                          className={clsx(row, shape, current ? "bg-[#14264a] font-medium text-white" : idle)}>
                          <Icon className={clsx("size-5 shrink-0", !current && "text-slate-500")} strokeWidth={1.75} aria-hidden />
                          {!collapsed && <span className="min-w-0 flex-1 truncate">{name}</span>}
                          {waiting > 0 && (collapsed
                            ? <span className={clsx("absolute top-2 right-2.5 size-2 rounded-full ring-2", current ? "ring-[#14264a]" : "ring-white", urgent ? "bg-amber-400" : "bg-slate-400")} aria-hidden />
                            : <span className={clsx("min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs tabular-nums", urgent ? "bg-amber-400 font-semibold text-amber-950" : current ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600")}>{waiting > 99 ? "99+" : waiting}</span>)}
                        </Link>
                      </Tip>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className={clsx("flex shrink-0 gap-1 border-t border-line p-3", collapsed && "flex-col")}>
          <Tip text={collapsed ? t("adm.back") : null}>
            <Link href="/dashboard" onClick={onNavigate} aria-label={t("adm.back")} className={clsx(row, shape, idle, "min-w-0 flex-1", collapsed && "flex-none")}>
              <ArrowLeft className="size-5 shrink-0 text-slate-500" strokeWidth={1.75} aria-hidden />{!collapsed && <span className="truncate">{t("adm.back")}</span>}
            </Link>
          </Tip>
          {onToggle && (
            <Tip text={toggleText}>
              <button type="button" onClick={onToggle} aria-label={toggleText} aria-expanded={!collapsed} className={clsx(row, idle, "shrink-0 justify-center", !collapsed && "w-11")}><Toggle className="size-5" strokeWidth={1.75} aria-hidden /></button>
            </Tip>
          )}
        </div>
      </div>
    </Tooltip.Provider>
  );
}
