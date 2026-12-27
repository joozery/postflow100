"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader } from "@/components/ui/data";
import { Empty } from "@/components/ui/misc";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Figures, Heading, Panel, Table, Tabs } from "./parts";
import type { WebsiteStats } from "./types";

const DAYS = ["7", "30", "90"] as const;
const percent = (success: number, failed: number) => Math.round((success / (success + failed)) * 100);

function Rate({ site }: { site: WebsiteStats }) {
  const { t } = useI18n();
  const all = site.success + site.failed;
  if (!all) return <span className="text-muted">—</span>;
  return (
    <div className="w-40">
      <p className="mb-1.5 flex justify-between text-xs"><span className="font-semibold">{percent(site.success, site.failed)}%</span><span className="text-muted">{t("adm.ofAttempts", { success: site.success, all })}</span></p>
      <div aria-hidden className="flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        {site.success > 0 && <span className="bg-primary" style={{ flexGrow: site.success }} />}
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
      <Heading title={t("adm.nav_websites")} hint={t("adm.websitesHint")} actions={<Tabs label={t("adm.period")} value={days} onChange={setDays} options={DAYS.map((d) => ({ value: d, label: t("adm.lastDays", { days: d }) }))} />} />
      <Loader<{ items: WebsiteStats[] }> path={`/admin/websites?days=${days}`}>
        {({ items }) => {
          const sum = (key: "success" | "failed" | "broken" | "listings") => items.reduce((total, s) => total + s[key], 0);
          const [success, failed] = [sum("success"), sum("failed")];
          return (
            <div className="space-y-5">
              <Figures items={[
                { label: t("adm.sitesUsed"), value: formatNumber(items.length, lang) },
                { label: t("adm.successRate"), value: success + failed ? `${percent(success, failed)}%` : "—", note: t("adm.ofAttempts", { success, all: success + failed }) },
                { label: t("adm.listings"), value: formatNumber(sum("listings"), lang) },
                { label: t("adm.brokenAccounts"), value: formatNumber(sum("broken"), lang) },
              ]} />
              <Panel>
                {!items.length ? <Empty /> : (
                  <Table head={[{ key: "adm.website" }, { key: "adm.successRate" }, { key: "adm.listings", right: true }, { key: "adm.connectedAccounts", right: true }, { key: "adm.averageTime", right: true }, { key: "adm.lastJob" }]}>
                    {items.map((s) => (
                      <tr key={s.key}>
                        <td className="min-w-64"><Link href={`/admin/jobs?website=${encodeURIComponent(s.key)}`} className="font-medium text-[#14264a] hover:text-primary hover:underline">{s.name}</Link>{s.lastError && <p className="mt-0.5 line-clamp-2 max-w-md text-xs text-muted" title={s.lastError}>{s.lastError}</p>}</td>
                        <td><Rate site={s} /></td>
                        <td className="text-right tabular-nums">{formatNumber(s.listings, lang)}</td>
                        <td className="text-right whitespace-nowrap tabular-nums">{s.connected}{s.broken > 0 && <p className="text-xs text-red-700">{t("adm.broken", { count: s.broken })}</p>}</td>
                        <td className="text-right whitespace-nowrap tabular-nums">{s.avgMs ? t("adm.seconds", { count: Math.round(s.avgMs / 1000) }) : "—"}</td>
                        <td className="whitespace-nowrap text-muted">{formatDate(s.lastAt, lang)}</td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Panel>
            </div>
          );
        }}
      </Loader>
    </>
  );
}
