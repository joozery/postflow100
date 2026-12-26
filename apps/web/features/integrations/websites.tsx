"use client";

import { Grid } from "@/components/ui/data";
import { Card, DemoBadge, PageHeader, Skeleton, table } from "@/components/ui/misc";
import { useWebsites } from "@/hooks/use-api";
import { useI18n } from "@/lib/i18n";
import { SiteCatalog } from "./site-catalog";

export function Websites() {
  const { t } = useI18n();
  const websites = useWebsites().data?.items;
  return (
    <>
      <PageHeader title={t("nav.websites")} description={t("websites.hint")} />
      <Card>
        {!websites ? <Skeleton /> : (
          <Grid head={["job.website", "websites.method", "websites.capabilities", "websites.rate"]}>
            {websites.map((w) => (
              <tr key={w.key}>
                <td className={table.td}><span className="flex items-center gap-2">{w.name}{w.isDemo && <DemoBadge />}</span></td>
                <td className={table.td}>{w.isDemo ? t("websites.simulated") : t(`method.${w.method}`)}</td>
                <td className={table.td}><div className="flex max-w-xl flex-wrap gap-1">{w.capabilities.map((c) => <span key={c} className="rounded border border-line px-1.5 text-xs">{t(`capability.${c}`)}</span>)}</div></td>
                <td className={table.td}>{w.rateLimitPerMinute}/min</td>
              </tr>
            ))}
          </Grid>
        )}
      </Card>
      <SiteCatalog />
    </>
  );
}
