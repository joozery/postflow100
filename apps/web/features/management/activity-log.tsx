"use client";

import type { Activity, Page } from "@/types";
import { useState } from "react";
import { Grid, Loader } from "@/components/ui/data";
import { Card, Empty, PageHeader, Pagination, table } from "@/components/ui/misc";
import { query } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

export function ActivityLog() {
  const { t, lang } = useI18n();
  const [page, setPage] = useState(1);
  return (
    <>
      <PageHeader title={t("nav.activity")} />
      <Card>
        <Loader<Page<Activity>> path={`/activity${query({ page })}`}>
          {(data) => !data.items.length ? <Empty /> : (
            <>
              <Grid head={["activity.time", "activity.user", "activity.action", "activity.target"]}>
                {data.items.map((a) => (
                  <tr key={a.id}>
                    <td className={`${table.td} text-muted`}>{formatDate(a.createdAt, lang)}</td>
                    <td className={table.td}>{a.userName}</td>
                    <td className={`${table.td} font-mono text-xs`}>{a.action}</td>
                    <td className={table.td}>{a.target}</td>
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
