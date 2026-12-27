"use client";

import { useState } from "react";
import { Grid, Loader } from "@/components/ui/data";
import { Card, Empty, PageHeader, Pagination, table } from "@/components/ui/misc";
import { query } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Activity as Entry, Page } from "@/types";
import { CustomerLink } from "./parts";

export function Activity() {
  const { t, lang } = useI18n();
  const [page, setPage] = useState(1);
  return (
    <>
      <PageHeader title={t("adm.nav_activity")} description={t("adm.activityHint")} />
      <Card>
        <Loader<Page<Entry & { organizationId: string; organizationName: string }>> path={`/admin/activity${query({ page })}`}>
          {(data) => !data.items.length ? <Empty /> : (
            <>
              <Grid head={["activity.time", "adm.customer", "activity.user", "activity.action", "activity.target"]}>
                {data.items.map((a) => (
                  <tr key={a.id}>
                    <td className={`${table.td} pl-4 whitespace-nowrap text-muted`}>{formatDate(a.createdAt, lang)}</td>
                    <td className={table.td}><CustomerLink id={a.organizationId} name={a.organizationName} /></td>
                    <td className={table.td}>{a.userName}</td>
                    <td className={`${table.td} whitespace-nowrap`}>{t(`act.${a.action}`)}</td>
                    <td className={`${table.td} [overflow-wrap:anywhere]`}>{a.target}</td>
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
