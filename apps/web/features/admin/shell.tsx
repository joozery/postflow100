"use client";

import clsx from "clsx";
import { ArrowLeft, ChartNoAxesCombined, Globe, History, ListOrdered, LogOut, Menu, ReceiptText, Tags, Users, X } from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Brand } from "@/components/brand";
import { useGet, useMe } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { AdminPayment } from "./types";
import type { Page } from "@/types";

const NAV = [
  { href: "/admin", key: "overview", icon: ChartNoAxesCombined },
  { href: "/admin/customers", key: "customers", icon: Users },
  { href: "/admin/payments", key: "payments", icon: ReceiptText },
  { href: "/admin/pricing", key: "pricing", icon: Tags },
  { href: "/admin/jobs", key: "jobs", icon: ListOrdered },
  { href: "/admin/websites", key: "websites", icon: Globe },
  { href: "/admin/activity", key: "activity", icon: History },
] as const;

function Side({ onNavigate }: { onNavigate: () => void }) {
  const { t, lang, setLang } = useI18n();
  const path = usePathname();
  const me = useMe().data;
  const waiting = useGet<Page<AdminPayment>>("/admin/payments?pageSize=1", { refetch: 60_000 }).data?.total ?? 0;
  const logout = async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    await signOut({ redirectTo: "/login" });
  };
  const quiet = "flex h-10 w-full items-center gap-3 rounded-md px-3 text-slate-600 hover:bg-slate-100";
  return (
    <div className="flex h-full flex-col border-r border-line bg-surface">
      <Link href="/admin" onClick={onNavigate} className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-5">
        <span className="w-28"><Brand /></span>
        <span className="rounded bg-[#14264a] px-1.5 py-0.5 text-[11px] font-semibold text-white">{t("adm.badge")}</span>
      </Link>
      <nav aria-label="admin" className="min-h-0 flex-1 overflow-y-auto p-3">
        <ul className="space-y-1">
          {NAV.map(({ href, key, icon: Icon }) => {
            const current = href === "/admin" ? path === href : path.startsWith(href);
            return (
              <li key={href}>
                <Link href={href} onClick={onNavigate} aria-current={current ? "page" : undefined}
                  className={clsx("flex h-10 items-center gap-3 rounded-md px-3 font-medium", current ? "bg-blue-50 text-primary" : "text-slate-700 hover:bg-slate-100")}>
                  <Icon className="size-[18px] shrink-0" aria-hidden />
                  <span className="flex-1">{t(`adm.nav_${key}`)}</span>
                  {key === "payments" && waiting > 0 && <span className="rounded-full bg-amber-100 px-2 text-xs font-semibold text-amber-900 tabular-nums">{waiting}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="border-t border-line p-3">
        <Link href="/dashboard" onClick={onNavigate} className={quiet}><ArrowLeft className="size-[18px]" aria-hidden />{t("adm.back")}</Link>
        <button type="button" onClick={() => void logout()} className={quiet}><LogOut className="size-[18px]" aria-hidden />{t("shell.signOut")}</button>
        <div className="mt-2 flex items-center gap-2 px-3">
          <p className="min-w-0 flex-1 truncate text-xs text-muted">{me?.email}</p>
          <button type="button" className="rounded px-1.5 py-1 text-xs font-semibold hover:bg-slate-100" onClick={() => setLang(lang === "th" ? "en" : "th")} aria-label={t("shell.language")}>{lang === "th" ? "EN" : "ไทย"}</button>
        </div>
      </div>
    </div>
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
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 lg:block"><Side onNavigate={() => {}} /></aside>
      {open && (
        <div className="fixed inset-0 z-30 flex lg:hidden">
          <aside className="w-64"><Side onNavigate={() => setOpen(false)} /></aside>
          <button type="button" className="flex flex-1 items-start bg-slate-900/40 p-4 text-white" aria-label={t("adm.close")} onClick={() => setOpen(false)}><X className="size-6" aria-hidden /></button>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface px-3 lg:hidden">
          <button type="button" className="rounded-md p-2 hover:bg-slate-100" onClick={() => setOpen(true)} aria-label={t("shell.menu")}><Menu className="size-5" aria-hidden /></button>
          <span className="w-24"><Brand /></span>
          <span className="rounded bg-[#14264a] px-1.5 py-0.5 text-[11px] font-semibold text-white">{t("adm.badge")}</span>
        </header>
        <main className="mx-auto w-full max-w-[1320px] min-w-0 flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
