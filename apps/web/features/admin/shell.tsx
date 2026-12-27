"use client";

import clsx from "clsx";
import { ChevronDown, Languages, LogOut, Menu } from "lucide-react";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Dialog, DropdownMenu, Popover } from "radix-ui";
import { useEffect, useState, type ReactNode } from "react";
import { Brand } from "@/components/brand";
import { useGet, useMe } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Avatar, Dot, SearchBox } from "./parts";
import { AdminSidebar } from "./sidebar";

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

const COLLAPSED = "admin-sidebar-collapsed";

/** The platform owner's own area. The API checks the right on every request; this only keeps others out of an empty page. */
export function AdminShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // Nothing is drawn before the user is known, so the stored choice cannot differ from the server's page.
  const [collapsed, setCollapsed] = useState(() => typeof window !== "undefined" && localStorage.getItem(COLLAPSED) === "1");
  const toggle = () => {
    localStorage.setItem(COLLAPSED, collapsed ? "0" : "1");
    setCollapsed(!collapsed);
  };
  const me = useMe().data;
  const refused = me?.isSuperAdmin === false;
  useEffect(() => {
    if (refused) router.replace("/dashboard");
  }, [refused, router]);
  if (!me?.isSuperAdmin) return null;
  return (
    <div className="flex min-h-screen">
      <aside className={clsx("sticky top-0 hidden h-screen shrink-0 transition-[width] duration-200 motion-reduce:transition-none lg:block", collapsed ? "w-[76px]" : "w-64")}><AdminSidebar collapsed={collapsed} onToggle={toggle} /></aside>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" />
          <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] lg:hidden"><Dialog.Title className="sr-only">{t("shell.menu")}</Dialog.Title><AdminSidebar onNavigate={() => setOpen(false)} /></Dialog.Content>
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
