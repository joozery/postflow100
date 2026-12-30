"use client";

import clsx from "clsx";
import { ChevronRight, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search, UserRound } from "lucide-react";
import { signOut } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useMe } from "@/hooks/use-api";
import { useJobEvents } from "@/hooks/use-job-events";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { findNavItem } from "./nav";
import { Notifications } from "./notifications";
import { Sidebar } from "./sidebar";

const menu = "z-50 w-72 rounded-lg border border-line bg-surface p-1 shadow-lg";
const menuItem = "flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 outline-none data-[highlighted]:bg-slate-100";

function Header({ onToggle, collapsed, onMobile, live }: { onToggle: () => void; collapsed: boolean; onMobile: () => void; live: boolean }) {
  const { t, lang, setLang } = useI18n();
  const router = useRouter();
  const me = useMe().data;

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    router.push(`/properties?q=${encodeURIComponent(q)}`);
  };
  const logout = async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    await signOut({ redirectTo: "/login" });
  };

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-surface px-3">
      <button className="rounded-md p-2 hover:bg-slate-100 lg:hidden" onClick={onMobile} aria-label={t("shell.menu")}><Menu className="size-5" /></button>
      <button className="hidden rounded-md p-2 hover:bg-slate-100 lg:block" onClick={onToggle} aria-label={t("shell.toggle")} aria-expanded={!collapsed}>
        {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
      </button>
      <form onSubmit={search} role="search" className="relative min-w-0 max-w-md flex-1">
        <Search className="absolute top-2.5 left-2.5 size-4 text-muted" aria-hidden />
        <input name="q" type="search" aria-label={t("shell.search")} placeholder={t("shell.search")} className="h-9 w-full rounded-md border border-line bg-bg pr-2 pl-8" />
      </form>
      <div className="ml-auto flex items-center gap-1">
        <span className="hidden items-center gap-1.5 px-2 text-xs text-muted sm:flex">
          <span className={clsx("size-2 rounded-full", live ? "bg-success" : "bg-warning")} aria-hidden />
          {t(live ? "shell.live" : "shell.polling")}
        </span>
        <button className="rounded-md px-2 py-1.5 text-xs font-semibold hover:bg-slate-100" onClick={() => setLang(lang === "th" ? "en" : "th")} aria-label={t("shell.language")}>
          {lang === "th" ? "EN" : "ไทย"}
        </button>
        <Notifications />
        <DropdownMenu.Root>
          <DropdownMenu.Trigger className="flex items-center gap-2 rounded-md p-2 hover:bg-slate-100" aria-label={t("shell.account")}>
            <UserRound className="size-5" />
            <span className="hidden max-w-32 truncate md:block">{me?.name}</span>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" className={menu}>
              <div className="border-b border-line px-2 py-1.5">
                <p className="truncate font-medium">{me?.organization.name}</p>
                <p className="truncate text-xs text-muted">{me?.email} · {me && t(`role.${me.role}`)}</p>
              </div>
              <DropdownMenu.Item className={menuItem} onSelect={() => router.push("/settings")}>{t("nav.settings")}</DropdownMenu.Item>
              <DropdownMenu.Item className={menuItem} onSelect={() => void logout()}><LogOut className="size-4" />{t("shell.signOut")}</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}

function Breadcrumbs() {
  const { t } = useI18n();
  const path = usePathname();
  const found = findNavItem(path);
  const parent = path.startsWith("/properties/") ? "nav.allProperties" : path.startsWith("/shortlists/") ? "nav.shortlists" : path.startsWith("/jobs/") ? "nav.queue" : null;
  const crumbs = found ? [t(found.group), t(found.item.key)] : parent ? [t(parent), t("common.details")] : [];
  return (
    <nav aria-label="breadcrumb" className="mb-2 flex items-center gap-1 text-xs text-muted">
      {crumbs.map((crumb, i) => (
        <span key={crumb} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="size-3" aria-hidden />}
          {crumb}
        </span>
      ))}
    </nav>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const live = useJobEvents();
  const router = useRouter();
  const path = usePathname();
  const me = useMe().data;
  // Only a convenience: the API refuses unpaid organizations on its own.
  const open = ["/subscription", "/notifications", "/admin", "/how-to"].some((p) => path.startsWith(p));
  const locked = !open && me?.subscriptionActive === false;
  useEffect(() => {
    if (locked) router.replace("/subscription");
  }, [locked, router]);
  return (
    <div className="flex min-h-screen">
      <aside className={clsx("sticky top-0 hidden h-screen shrink-0 lg:block", collapsed ? "w-16" : "w-64")}>
        <Sidebar collapsed={collapsed} onNavigate={() => {}} />
      </aside>
      {mobile && (
        <div className="fixed inset-0 z-30 flex lg:hidden">
          <aside className="w-64"><Sidebar collapsed={false} onNavigate={() => setMobile(false)} /></aside>
          <button className="flex-1 bg-slate-900/40" aria-label="close" onClick={() => setMobile(false)} />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} onMobile={() => setMobile(true)} live={live} />
        <main className="min-w-0 flex-1 p-4 xl:p-6">
          <Breadcrumbs />
          {open || me?.subscriptionActive ? children : null}
        </main>
      </div>
    </div>
  );
}
