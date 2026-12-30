"use client";

import { Brand } from "@/components/brand";
import clsx from "clsx";
import houses from "./houses.jpg";
import { Check, Copy, MessageCircle, ChevronDown, House, Crown, Settings, ChartNoAxesCombined, Megaphone, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/hooks/use-api";
import { useI18n } from "@/lib/i18n";
import { LINE_ID, LINE_URL } from "@/lib/line";
import { NAV, type NavItem } from "./nav";

function Support({ collapsed }: { collapsed: boolean }) {
  const { t, lang } = useI18n();
  const [copied, setCopied] = useState(false);
  const label = lang === "th" ? "ติดต่อ / ขอความช่วยเหลือ" : "Contact support";
  async function copyId() {
    try {
      await navigator.clipboard.writeText(LINE_ID);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("LINE ID", LINE_ID);
    }
  }
  if (collapsed) return (
    <a href={LINE_URL} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}
      className="mx-auto my-2 rounded-full bg-green-700 p-2 text-white hover:bg-green-600">
      <MessageCircle className="size-5" />
    </a>
  );
  return (
    <div className="mx-2 my-2 flex shrink-0 items-center rounded-2xl border border-sky-400/25 bg-gradient-to-r from-slate-900 to-[#10213b] py-2 pr-2">
      <span aria-hidden className="h-14 w-[68px] shrink-0 bg-no-repeat contrast-125 mix-blend-screen"
        style={{ backgroundImage: `url(${houses.src})`, backgroundSize: "140px", backgroundPosition: "center -70px" }} />
      <div className="flex-1 border-l border-sky-300/20 pl-2">
        <p className="mb-1 text-center text-[11px] font-semibold text-white">{label}</p>
        <div className="flex items-center rounded-full border border-green-400 bg-green-800 text-white">
          <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="flex flex-1 items-center justify-center gap-1 py-1 text-sm font-bold hover:underline">
            <span className="rounded-full bg-white px-1 py-1 text-[9px] text-green-800">LINE</span>{LINE_ID}
          </a>
          <button type="button" aria-label={copied ? t("facebook.copied") : t("billing.copy") + " LINE ID"} onClick={copyId} className="rounded-full p-2 hover:bg-white/15">
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Detail pages have no menu entry of their own, so they highlight their list. */
function activeHref(path: string): string {
  if (NAV.some((g) => g.items.some((i) => i.href === path))) return path;
  if (path.startsWith("/properties/")) return "/properties";
  if (path.startsWith("/shortlists/")) return "/shortlists";
  if (path.startsWith("/jobs/")) return "/publishing/queue";
  return path;
}

const groupIcons: Record<string, LucideIcon> = {
  "nav.overview": House,
  "nav.integrations": Megaphone,
  "nav.analytics": ChartNoAxesCombined,
  "nav.management": Settings,
};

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
            current ? "bg-gradient-to-r from-blue-600/35 to-blue-700/20 ring-2 ring-blue-500 font-semibold text-white" : "text-slate-200 hover:bg-white/5 hover:text-slate-100",
          )}
        >
          {current && <span className="absolute top-2 bottom-2 -left-3 w-1 rounded-r-full bg-primary" aria-hidden />}
          <Icon className={clsx("size-[18px] shrink-0", current ? "text-blue-400" : "text-blue-100 group-hover:text-slate-300")} aria-hidden />
          {!collapsed && <span className="truncate">{t(key)}</span>}
        </Link>
      </li>
    );
  };

  return (
    <div className="flex h-full flex-col border-r border-white/5 bg-sidebar text-slate-300">
      <Link href="/dashboard" onClick={onNavigate} className={clsx("relative isolate flex h-20 shrink-0 items-center overflow-hidden bg-gradient-to-b from-[#091426] to-[#143764]", collapsed ? "justify-center" : "px-4")}>
        {!collapsed && <span aria-hidden className="absolute inset-y-0 right-0 -z-10 w-[114px] bg-no-repeat contrast-125 mix-blend-screen"
          style={{ backgroundImage: `url(${houses.src})`, backgroundSize: "185px", backgroundPosition: "center 0" }} />}
        <Brand dark collapsed={collapsed} organization={me?.organization.name} />
      </Link>

      <nav aria-label="main" className="min-h-0 flex-1 overflow-y-auto px-3 py-2 [scrollbar-width:thin] [scrollbar-color:#284368_transparent]">
        {NAV.map((group, index) => {
          const items = group.items.filter((i) => !i.superAdmin || me?.isSuperAdmin);
          const GroupIcon = groupIcons[group.group] ?? items[0].icon;
          const hasActive = items.some((i) => i.href === active);
          const single = items.length === 1;
          const open = collapsed || single || (choices[group.group] ?? (hasActive || DEFAULT_OPEN.includes(group.group)));
          return (
            <div key={group.group} className={clsx(index > 0 && "mt-1 border-t border-blue-200/15 pt-1")}>
              {!collapsed && !single && (
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setChoices((c) => ({ ...c, [group.group]: !open }))}
                  className={clsx("flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left font-semibold hover:bg-white/5", open ? "text-[13px] text-blue-300" : "text-[15px] text-white")}
                >
                  {!open && <GroupIcon className="size-5" aria-hidden />}
                  <span className="flex-1">{t(group.group)}</span>
                  <ChevronDown className={clsx("size-4 text-blue-300 transition-transform", !open && "-rotate-90")} aria-hidden />
                </button>
              )}
              {open && <ul className="space-y-0.5">{items.map(item)}</ul>}
            </div>
          );
        })}
      </nav>

      <Support collapsed={collapsed} />
      {me && (
        <Link
          href="/settings"
          onClick={onNavigate}
          title={`${me.name} · ${t(`role.${me.role}`)}`}
          className={clsx("flex shrink-0 items-center gap-3 border-t border-white/10 py-3 hover:bg-white/5", collapsed ? "justify-center" : "px-4")}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-900 text-xs font-semibold text-white" aria-hidden>
            {me.name.trim().slice(0, 1).toUpperCase()}
          </span>
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-medium text-slate-100">{me.name}</span>
                <span className="block truncate text-xs text-blue-200/80">{t(`role.${me.role}`)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 rounded-full border border-blue-500/70 bg-blue-600/25 px-2 py-1 text-[11px] font-semibold text-blue-200"><Crown className="size-3.5 text-sky-400" aria-hidden />{me.plan}</span>
            </>
          )}
        </Link>
      )}
    </div>
  );
}
