"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Grid } from "@/components/ui/data";
import { Card, Skeleton, table } from "@/components/ui/misc";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { CatalogSite, SiteStatus } from "@/types";

const STATUSES: SiteStatus[] = ["online", "blocked", "down", "closed", "gone"];
const TONE: Record<SiteStatus, string> = {
  online: "bg-emerald-50 text-emerald-700", blocked: "bg-amber-50 text-amber-800",
  down: "bg-amber-50 text-amber-800", closed: "bg-slate-100 text-slate-600", gone: "bg-red-50 text-red-700",
};

export function SiteCatalog() {
  const { t, lang } = useI18n();
  const [filter, setFilter] = useState<SiteStatus | "all">("online");
  const { data } = useQuery({
    queryKey: ["/websites/catalog"],
    queryFn: () => api<{ checkedAt: string; items: CatalogSite[] }>("/websites/catalog"),
  });
  if (!data) return <Card className="mt-4 p-4"><Skeleton /></Card>;
  const rows = data.items.filter((s) => filter === "all" || s.status === filter);
  return (
    <Card className="mt-4 p-4">
      <h2 className="font-semibold">{t("catalog.title")}</h2>
      <p className="mb-3 text-sm text-muted">{t("catalog.hint")} {formatDate(data.checkedAt, lang)}</p>
      <div className="mb-3 flex flex-wrap gap-1">
        {(["all", ...STATUSES] as const).map((s) => (
          <button key={s} type="button" onClick={() => setFilter(s)} aria-pressed={filter === s} className={`rounded-full border px-3 py-1 text-xs ${filter === s ? "border-primary bg-primary text-white" : "border-line"}`}>
            {t(`catalog.${s}`)} ({data.items.filter((x) => s === "all" || x.status === s).length})
          </button>
        ))}
      </div>
      <Grid head={["catalog.order", "job.website", "common.status", "catalog.support"]}>
        {rows.map((s) => (
          <tr key={s.domain}>
            <td className={table.td}>{s.order ?? t("catalog.special")}</td>
            <td className={table.td}>
              {s.status === "gone" ? s.domain : <a href={`https://${s.domain.split(" / ")[0]}`} target="_blank" rel="noreferrer noopener" className="text-primary hover:underline">{s.domain}</a>}
              {s.note && <p className="text-xs text-muted">{s.note}</p>}
            </td>
            <td className={table.td}><span className={`rounded px-2 py-0.5 text-xs ${TONE[s.status]}`}>{t(`catalog.${s.status}`)}</span></td>
            <td className={`${table.td} text-xs`}>{t(s.supported ? "catalog.supported" : s.connectable ? "catalog.connectable" : "catalog.unsupported")}</td>
          </tr>
        ))}
      </Grid>
    </Card>
  );
}
