"use client";

import { Brand } from "@/components/brand";
import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/hooks/use-api";
import { useI18n } from "@/lib/i18n";
import { NAV, type NavItem } from "./nav";

/** Detail pages have no menu entry of their own, so they highlight their list. */
function activeHref(path: string): string {
  if (NAV.some((g) => g.items.some((i) => i.href === path))) return path;
  if (path.startsWith("/properties/")) return "/properties";
  if (path.startsWith("/jobs/")) return "/publishing/queue";
  return path;
}

const DEFAULT_OPEN = ["nav.propertyManagement", "nav.publishing"];

export function Sidebar({ collapsed, onNavigate }: { collapsed: boolean; onNavigate: () => void }) {
  const { t } = useI18n();
  const active = activeHref(usePathname());
  const me = useMe().data;
  // Only the user's own choices are stored; the group of the current page opens by default.
  const [choices, setChoices] = useState<Record<string, boolean>>({});

  const item = ({ href, key, icon: Icon }: NavItem) => {
    const current = active === href;
    return (
      <li key={href}>
        <Link
          href={href}
          onClick={onNavigate}
          title={collapsed ? t(key) : undefined}
          aria-label={t(key)}
          aria-current={current ? "page" : undefined}
          className={clsx(
            "group relative flex h-9 items-center gap-3 rounded-lg transition-colors",
            collapsed ? "justify-center" : "px-3",
            current ? "bg-primary/20 font-medium text-white" : "text-slate-400 hover:bg-white/5 hover:text-slate-100",
          )}
        >
          {current && <span className="absolute top-2 bottom-2 -left-3 w-1 rounded-r-full bg-primary" aria-hidden />}
          <Icon className={clsx("size-[18px] shrink-0", current ? "text-blue-400" : "text-slate-500 group-hover:text-slate-300")} aria-hidden />
          {!collapsed && <span className="truncate">{t(key)}</span>}
        </Link>
      </li>
    );
  };

  return (
    <div className="flex h-full flex-col border-r border-white/5 bg-sidebar text-slate-300">
      <Link href="/dashboard" onClick={onNavigate} className={clsx("flex h-14 shrink-0 items-center gap-3 border-b border-white/10", collapsed ? "justify-center" : "px-4")}>
        <Brand dark collapsed={collapsed} organization={me?.organization.name} />
      </Link>

      <nav aria-label="main" className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {NAV.map((group, index) => {
          const items = group.items.filter((i) => !i.superAdmin || me?.isSuperAdmin);
          const hasActive = items.some((i) => i.href === active);
          const single = items.length === 1;
          const open = collapsed || single || (choices[group.group] ?? (hasActive || DEFAULT_OPEN.includes(group.group)));
          return (
            <div key={group.group} className={clsx(index > 0 && (collapsed ? "mt-2 border-t border-white/10 pt-2" : "mt-1"))}>
              {!collapsed && !single && (
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setChoices((c) => ({ ...c, [group.group]: !open }))}
                  className={clsx("flex h-8 w-full items-center justify-between rounded-lg px-3 text-xs font-semibold hover:text-slate-200", hasActive ? "text-slate-300" : "text-slate-500")}
                >
                  {t(group.group)}
                  <ChevronDown className={clsx("size-3.5 transition-transform", !open && "-rotate-90")} aria-hidden />
                </button>
              )}
              {open && <ul className="space-y-0.5">{items.map(item)}</ul>}
            </div>
          );
        })}
      </nav>

      {me && (
        <Link
          href="/settings"
          onClick={onNavigate}
          title={`${me.name} · ${t(`role.${me.role}`)}`}
          className={clsx("flex shrink-0 items-center gap-3 border-t border-white/10 py-3 hover:bg-white/5", collapsed ? "justify-center" : "px-4")}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-white" aria-hidden>
            {me.name.trim().slice(0, 1).toUpperCase()}
          </span>
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-medium text-slate-100">{me.name}</span>
                <span className="block truncate text-xs text-slate-500">{t(`role.${me.role}`)}</span>
              </span>
              <span className="rounded border border-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">{me.plan}</span>
            </>
          )}
        </Link>
      )}
    </div>
  );
}
