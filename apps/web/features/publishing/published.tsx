"use client";

import type { Listing, Page } from "@/types";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Grid, Loader } from "@/components/ui/data";
import { Card, Empty, PageHeader, Pagination, table } from "@/components/ui/misc";
import { useAction } from "@/hooks/use-action";
import { useCan } from "@/hooks/use-api";
import { api, query } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

export function Published() {
  const { t, lang } = useI18n();
  const can = useCan();
  const [page, setPage] = useState(1);
  const act = useAction((v: { id: string; action: string }) => api(`/listings/${v.id}/actions`, { method: "POST", body: { action: v.action } }));
  const auto = useAction((v: { id?: string; enabled: boolean }) =>
    api(v.id ? `/listings/${v.id}/auto-renew` : "/listings/auto-renew", { method: "PUT", body: { enabled: v.enabled } }));
  return (
    <>
      <PageHeader
        title={t("nav.published")}
        description={t("published.autoHint")}
        actions={can.edit && (
          <>
            <Button variant="primary" loading={auto.isPending} onClick={() => auto.mutate({ enabled: true })}>{t("published.autoAll")}</Button>
            <Button onClick={() => auto.mutate({ enabled: false })}>{t("published.autoNone")}</Button>
          </>
        )}
      />
      <Card>
        <Loader<Page<Listing>> path={`/listings${query({ page })}`}>
          {(data) => !data.items.length ? <Empty /> : (
            <>
              <Grid head={["job.property", "job.website", "published.url", "published.at", "published.auto", "common.actions"]}>
                {data.items.map((l) => (
                  <tr key={l.id}>
                    <td className={table.td}><span className="font-mono text-xs">{l.propertyCode}</span><p>{l.propertyTitle}</p></td>
                    <td className={table.td}>{l.websiteName}<p className="text-xs text-muted">{l.accountLabel}</p></td>
                    <td className={table.td}><a href={l.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">{l.externalId}</a></td>
                    <td className={`${table.td} text-muted`}>{formatDate(l.publishedAt, lang)}{l.renewedAt && <p className="text-xs">{t("published.renewed")}: {formatDate(l.renewedAt, lang)}</p>}</td>
                    <td className={table.td}>
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        aria-label={`${t("published.auto")} ${l.propertyCode} ${l.websiteName}`}
                        checked={!!l.autoRenew}
                        disabled={!can.edit || auto.isPending}
                        onChange={(e) => auto.mutate({ id: l.id, enabled: e.target.checked })}
                      />
                    </td>
                    <td className={table.td}>
                      {can.edit && (
                        <div className="flex gap-1">
                          <Button size="sm" onClick={() => act.mutate({ id: l.id, action: "update" })}>{t("action.update")}</Button>
                          <Button size="sm" onClick={() => act.mutate({ id: l.id, action: "renew" })}>{t("action.renew")}</Button>
                          <Confirm title={t("published.removeTitle", { code: l.propertyCode })} onConfirm={() => act.mutate({ id: l.id, action: "delete" })}>
                            <Button size="sm" variant="danger">{t("action.delete")}</Button>
                          </Confirm>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </Grid>
              <Pagination page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
            </>
          )}
        </Loader>
      </Card>
    </>
  );
}
