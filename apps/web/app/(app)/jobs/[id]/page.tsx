"use client";

import { useParams } from "next/navigation";
import { Card, ErrorState, PageHeader, Skeleton, StatusBadge, table } from "@/components/ui/misc";
import { JobTable } from "@/features/publishing/job-table";
import { useGet } from "@/hooks/use-api";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Job, JobStatus } from "@/types";

interface Log {
  id: string;
  level: string;
  status: JobStatus;
  attempt: number;
  message: string;
  createdAt: string;
}

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const { t, lang } = useI18n();
  const job = useGet<Job>(`/jobs/${id}`, { refetch: 3000 });
  const logs = useGet<{ items: Log[] }>(`/jobs/${id}/logs`, { refetch: 3000 });
  if (job.isError) return <ErrorState error={job.error} />;
  if (!job.data) return <Skeleton />;
  return (
    <div className="space-y-4">
      <PageHeader title={`${job.data.propertyCode} → ${job.data.websiteName}`} description={job.data.errorCode ?? undefined} />
      <Card><JobTable jobs={[job.data]} /></Card>
      <Card title={t("job.viewLog")}>
        {!logs.data ? <Skeleton /> : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead><tr>{["activity.time", "job.attempt", "common.status", "job.message"].map((k) => <th key={k} className={table.th}>{t(k)}</th>)}</tr></thead>
              <tbody>
                {logs.data.items.map((l) => (
                  <tr key={l.id}>
                    <td className={`${table.td} whitespace-nowrap text-muted`}>{formatDate(l.createdAt, lang)}</td>
                    <td className={table.td}>{l.attempt}</td>
                    <td className={table.td}><StatusBadge status={l.status} /></td>
                    <td className={`${table.td} ${l.level === "warning" ? "text-amber-800" : ""}`}>{l.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
