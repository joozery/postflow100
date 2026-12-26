"use client";

import Link from "next/link";
import type { Notification } from "@/types";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/data";
import { Card, Empty, PageHeader, StatusBadge } from "@/components/ui/misc";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

export function Notifications() {
  const { t, lang } = useI18n();
  const read = useAction(() => api("/notifications/read", { method: "POST", body: {} }));
  return (
    <>
      <PageHeader title={t("nav.notifications")} actions={<Button onClick={() => read.mutate(undefined)}>{t("notifications.readAll")}</Button>} />
      <Card>
        <Loader<{ items: Notification[] }> path="/notifications?limit=100">
          {(data) => !data.items.length ? <Empty /> : (
            <ul>
              {data.items.map((n) => (
                <li key={n.id} className="border-b border-line px-4 py-2 last:border-0">
                  <Link href={n.link} className="flex items-center gap-3">
                    <StatusBadge status={n.kind} />
                    <span className="min-w-0 flex-1"><span className={n.readAt ? "" : "font-semibold"}>{n.title}</span><span className="block truncate text-xs text-muted">{n.message}</span></span>
                    <span className="text-xs text-muted">{formatDate(n.createdAt, lang)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Loader>
      </Card>
    </>
  );
}
