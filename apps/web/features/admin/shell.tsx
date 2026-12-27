"use client";

import clsx from "clsx";
import { ArrowLeft, ChevronDown, Globe, History, Languages, LayoutDashboard, ListOrdered, LogOut, Menu, ReceiptText, Tags, Users } from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Dialog, DropdownMenu, Popover } from "radix-ui";
import { useEffect, useState, type ReactNode } from "react";
import { Brand } from "@/components/brand";
import { useGet, useMe } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Page } from "@/types";
import { Avatar, Dot, SearchBox } from "./parts";
import type { AdminPayment } from "./types";

const NAV = [
  { title: null, items: [{ href: "/admin", key: "overview", icon: LayoutDashboard }] },
  { title: "adm.group_business", items: [
    { href: "/admin/customers", key: "customers", icon: Users },
    { href: "/admin/payments", key: "payments", icon: ReceiptText },
    { href: "/admin/pricing", key: "pricing", icon: Tags },
  ] },
  { title: "adm.group_system", items: [
    { href: "/admin/jobs", key: "jobs", icon: ListOrdered },
    { href: "/admin/websites", key: "websites", icon: Globe },
    { href: "/admin/activity", key: "activity", icon: History },
  ] },
] as const;

function Side({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const path = usePathname();
  const waiting = useGet<Page<AdminPayment>>("/admin/payments?pageSize=1", { refetch: 60_000 }).data?.total ?? 0;
  return (
    <div className="flex h-full flex-col border-r border-line bg-surface">
      <Link href="/admin" onClick={onNavigate} className="flex h-16 shrink-0 items-center gap-3 px-5">
        <span className="w-28"><Brand /></span>
        <span className="border-l border-line pl-3 text-xs font-medium text-muted">{t("adm.badge")}</span>
      </Link>
      <nav aria-label={t("adm.badge")} className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
        {NAV.map(({ title, items }) => (
          <div key={title ?? ""} className="mb-5">
            {title && <p className="mb-1.5 px-3 text-xs text-muted">{t(title)}</p>}
            <ul className="space-y-0.5">
              {items.map(({ href, key, icon: Icon }) => {
                const current = href === "/admin" ? path === href : path.startsWith(href);
                return (
                  <li key={href}>
                    <Link href={href} onClick={onNavigate} aria-current={current ? "page" : undefined}
                      className={clsx("flex h-10 items-center gap-3 rounded-lg px-3", current ? "bg-[#14264a] font-medium text-white" : "text-slate-700 hover:bg-slate-100")}>
                      <Icon className={clsx("size-[18px] shrink-0", !current && "text-slate-500")} strokeWidth={1.75} aria-hidden />
                      <span className="flex-1">{t(`adm.nav_${key}`)}</span>
                      {key === "payments" && waiting > 0 && <span className="min-w-5 rounded-full bg-amber-400 px-1.5 text-center text-xs font-semibold text-amber-950 tabular-nums">{waiting}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <Link href="/dashboard" className="flex h-10 items-center gap-3 rounded-lg px-3 text-slate-700 hover:bg-slate-100"><ArrowLeft className="size-[18px] text-slate-500" strokeWidth={1.75} aria-hidden />{t("adm.back")}</Link>
      </div>
    </div>
  );
}

function Health() {
  const { t } = useI18n();
  const { data, isError } = useGet<{ mongodb: boolean; redis: boolean; workers: number }>("/admin/health", { refetch: 60_000 });
  if (!data && !isError) return null;
  const parts = [["db", !!data?.mongodb], ["queue", !!data?.redis], ["worker", !!data?.workers]] as const;
  const fine = parts.every(([, ok]) => ok);
  return (
    <Popover.Root>
      <Popover.Trigger className="flex h-10 items-center rounded-lg px-3 hover:bg-slate-100 data-[state=open]:bg-slate-100">
        <Dot tone={fine ? "green" : "red"}><span className="max-sm:sr-only">{t(fine ? "adm.allOk" : "adm.someDown")}</span></Dot>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="z-40 w-64 rounded-xl border border-line bg-surface p-4 shadow-lg">
          <p className="mb-2 font-semibold text-[#14264a]">{t("adm.health")}</p>
          <ul className="space-y-2.5">
            {parts.map(([key, ok]) => <li key={key} className="flex justify-between"><span className="text-slate-600">{t(`adm.health_${key}`)}</span><Dot tone={ok ? "green" : "red"}>{t(ok ? "adm.ok" : "adm.down")}</Dot></li>)}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Account({ name, email }: { name: string; email: string }) {
  const { t, lang, setLang } = useI18n();
  const logout = async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    await signOut({ redirectTo: "/login" });
  };
  const item = "flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 outline-none data-highlighted:bg-slate-100";
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger aria-label={t("adm.account")} className="flex h-11 items-center gap-2 rounded-lg px-1.5 hover:bg-slate-100 data-[state=open]:bg-slate-100">
        <Avatar name={name || email} /><ChevronDown className="size-4 text-muted max-sm:hidden" aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className="z-40 w-64 rounded-xl border border-line bg-surface p-1.5 shadow-lg">
          <div className="border-b border-line px-2.5 pt-1.5 pb-2.5"><p className="truncate font-medium">{name}</p><p className="truncate text-xs text-muted">{email}</p></div>
          <DropdownMenu.Item className={clsx(item, "mt-1.5")} onSelect={() => setLang(lang === "th" ? "en" : "th")}><Languages className="size-4 text-muted" aria-hidden />{lang === "th" ? "English" : "ภาษาไทย"}</DropdownMenu.Item>
          <DropdownMenu.Item className={item} onSelect={() => void logout()}><LogOut className="size-4 text-muted" aria-hidden />{t("shell.signOut")}</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function Find() {
  const { t } = useI18n();
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form role="search" className="hidden md:block" onSubmit={(e) => { e.preventDefault(); if (q.trim()) { router.push(`/admin/customers?q=${encodeURIComponent(q.trim())}`); setQ(""); } }}>
      <SearchBox value={q} onChange={setQ} label={t("adm.findCustomer")} className="sm:w-80 [&_input]:bg-slate-50" />
    </form>
  );
}

/** The platform owner's own area. The API checks the right on every request; this only keeps others out of an empty page. */
export function AdminShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const me = useMe().data;
  const refused = me?.isSuperAdmin === false;
  useEffect(() => {
    if (refused) router.replace("/dashboard");
  }, [refused, router]);
  if (!me?.isSuperAdmin) return null;
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 lg:block"><Side /></aside>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" />
          <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 w-64 lg:hidden"><Dialog.Title className="sr-only">{t("shell.menu")}</Dialog.Title><Side onNavigate={() => setOpen(false)} /></Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-line bg-surface px-3 lg:px-8">
          <button type="button" className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label={t("shell.menu")}><Menu className="size-5" aria-hidden /></button>
          <span className="w-24 lg:hidden"><Brand /></span>
          <Find />
          <div className="ml-auto flex items-center gap-1"><Health /><Account name={me.name} email={me.email} /></div>
        </header>
        <main className="mx-auto w-full max-w-[1360px] min-w-0 flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
