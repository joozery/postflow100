"use client";

import Link from "next/link";
import { useState } from "react";
import { Grid, Loader } from "@/components/ui/data";
import { Card, Empty, PageHeader, table } from "@/components/ui/misc";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Tabs } from "./parts";
import type { WebsiteStats } from "./types";

const DAYS = ["7", "30", "90"] as const;

function Rate({ site }: { site: WebsiteStats }) {
  const { t } = useI18n();
  const all = site.success + site.failed;
  if (!all) return <span className="text-xs text-muted">{t("adm.noAttempts")}</span>;
  const rate = Math.round((site.success / all) * 100);
  return (
    <div className="min-w-32">
      <p className="mb-1 text-xs"><span className="font-semibold">{rate}%</span> <span className="text-muted">{t("adm.ofAttempts", { success: site.success, all })}</span></p>
      <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {site.success > 0 && <span className="bg-success" style={{ flexGrow: site.success }} />}
        {site.failed > 0 && <span className="bg-error" style={{ flexGrow: site.failed }} />}
      </div>
    </div>
  );
}

export function Websites() {
  const { t, lang } = useI18n();
  const [days, setDays] = useState<(typeof DAYS)[number]>("30");
  return (
    <>
      <PageHeader title={t("adm.nav_websites")} description={t("adm.websitesHint")} actions={<Tabs label={t("adm.period")} value={days} onChange={setDays} options={DAYS.map((d) => ({ value: d, label: t("adm.lastDays", { days: d }) }))} />} />
      <Card>
        <Loader<{ items: WebsiteStats[] }> path={`/admin/websites?days=${days}`}>
          {({ items }) => !items.length ? <Empty /> : (
            <Grid head={["job.website", "adm.successRate", "adm.listings", "adm.connectedAccounts", "adm.averageTime", "adm.lastJob", "adm.lastError"]}>
              {items.map((s) => (
                <tr key={s.key}>
                  <td className={`${table.td} pl-4`}><Link href={`/admin/jobs?website=${encodeURIComponent(s.key)}`} className="font-medium whitespace-nowrap hover:text-primary hover:underline">{s.name}</Link></td>
                  <td className={table.td}><Rate site={s} /></td>
                  <td className={`${table.td} tabular-nums`}>{formatNumber(s.listings, lang)}</td>
                  <td className={`${table.td} whitespace-nowrap tabular-nums`}>{s.connected}{s.broken > 0 && <span className="ml-1.5 text-xs text-error">{t("adm.broken", { count: s.broken })}</span>}</td>
                  <td className={`${table.td} whitespace-nowrap tabular-nums`}>{s.avgMs ? t("adm.seconds", { count: Math.round(s.avgMs / 1000) }) : "—"}</td>
                  <td className={`${table.td} whitespace-nowrap text-muted`}>{formatDate(s.lastAt, lang)}</td>
                  <td className={`${table.td} min-w-56 text-xs text-slate-600 [overflow-wrap:anywhere]`}>{s.lastError || "—"}</td>
                </tr>
              ))}
            </Grid>
          )}
        </Loader>
      </Card>
    </>
  );
}
