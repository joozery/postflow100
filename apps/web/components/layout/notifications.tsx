"use client";

import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Bell, CheckCheck, CheckCircle2, CircleAlert, Info, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { useGet } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Notification } from "@/types";

const KINDS: Partial<Record<Notification["kind"], { icon: typeof Info; tone: string }>> = {
  success: { icon: CheckCircle2, tone: "bg-green-50 text-success" },
  failed: { icon: CircleAlert, tone: "bg-red-50 text-error" },
  verification_required: { icon: ShieldAlert, tone: "bg-amber-50 text-amber-600" },
};
const OTHER = { icon: Info, tone: "bg-slate-100 text-muted" };

export function Notifications() {
  const { t, lang } = useI18n();
  const client = useQueryClient();
  const router = useRouter();
  const data = useGet<{ items: Notification[]; unread: number }>("/notifications", { refetch: 30_000 }).data;
  const unread = data?.unread ?? 0;

  const markRead = async (ids?: string[]) => {
    await api("/notifications/read", { method: "POST", body: ids ? { ids } : {} });
    await client.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/notifications") });
  };

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="relative rounded-md p-2 hover:bg-slate-100 data-[state=open]:bg-slate-100" aria-label={t("nav.notifications")}>
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} collisionPadding={8} className="z-50 w-[min(24rem,calc(100vw-1rem))] overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <p className="font-semibold">
              {t("nav.notifications")}
              {unread > 0 && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-xs text-primary">{unread}</span>}
            </p>
            {unread > 0 && (
              <DropdownMenu.Item
                className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs text-primary outline-none data-[highlighted]:bg-blue-50"
                onSelect={(e) => {
                  e.preventDefault(); // stay open so the result is visible
                  void markRead();
                }}
              >
                <CheckCheck className="size-3.5" aria-hidden />{t("notifications.readAll")}
              </DropdownMenu.Item>
            )}
          </div>

          <div className="max-h-[min(24rem,60vh)] overflow-y-auto">
            {!data?.items.length && <p className="px-4 py-8 text-center text-muted">{t("common.empty")}</p>}
            {data?.items.slice(0, 8).map((n) => {
              const { icon: Icon, tone } = KINDS[n.kind] ?? OTHER;
              return (
                <DropdownMenu.Item
                  key={n.id}
                  className={clsx("flex cursor-pointer gap-3 border-b border-line px-4 py-3 outline-none last:border-0 data-[highlighted]:bg-slate-50", !n.readAt && "bg-blue-50/40")}
                  onSelect={() => {
                    void markRead([n.id]);
                    router.push(n.link);
                  }}
                >
                  <span className={clsx("flex size-8 shrink-0 items-center justify-center rounded-full", tone)}><Icon className="size-4" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className={clsx("flex-1", !n.readAt && "font-semibold")}>{t(`status.${n.kind}`)}</span>
                      {!n.readAt && <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden />}
                    </span>
                    <span className="block truncate text-slate-700">{n.title}</span>
                    {/* Success needs no explanation; problems do. */}
                    {n.kind !== "success" && <span className="line-clamp-2 text-xs text-muted">{n.message}</span>}
                    <span className="mt-0.5 block text-xs text-muted">{formatDate(n.createdAt, lang)}</span>
                  </span>
                </DropdownMenu.Item>
              );
            })}
          </div>

          <DropdownMenu.Item
            className="cursor-pointer border-t border-line px-4 py-2.5 text-center font-medium text-primary outline-none data-[highlighted]:bg-slate-50"
            onSelect={() => router.push("/notifications")}
          >
            {t("notifications.viewAll")}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
