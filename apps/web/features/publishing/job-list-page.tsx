"use client";

import { useState } from "react";
import { LinkButton } from "@/components/ui/button";
import { Card, ErrorState, PageHeader, Pagination, Skeleton } from "@/components/ui/misc";
import { useCan, useGet } from "@/hooks/use-api";
import { query } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { JobList, JobStatus } from "@/types";
import { JobTable, RUNNING } from "./job-table";

const VIEWS: Record<string, JobStatus[]> = {
  queue: ["queued", ...RUNNING, "verification_required"],
  scheduled: ["scheduled"],
  failed: ["failed"],
  history: [],
};

export function JobListPage({ view }: { view: "queue" | "scheduled" | "failed" | "history" }) {
  const { t } = useI18n();
  const can = useCan();
  const [page, setPage] = useState(1);
  const jobs = useGet<JobList>(`/jobs${query({ status: VIEWS[view]!.join(","), page })}`, { refetch: view === "queue" ? 3000 : 15_000 });
  const count = (...statuses: JobStatus[]) => statuses.reduce((sum, s) => sum + (jobs.data?.summary[s] ?? 0), 0);

  return (
    <>
      <PageHeader title={t(`nav.${view}`)} actions={can.edit && <LinkButton variant="primary" href="/publishing/new">{t("nav.newCampaign")}</LinkButton>} />
      {view === "queue" && (
        <dl className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["monitor.active", count(...RUNNING)],
            ["monitor.queued", count("queued")],
            ["monitor.completed", count("success")],
            ["monitor.failed", count("failed")],
          ].map(([key, value]) => (
            <div key={key} className="rounded-lg border border-line bg-surface px-4 py-2">
              <dt className="text-xs text-muted">{t(String(key))}</dt>
              <dd className="text-xl font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <Card>
        {jobs.isError ? <ErrorState error={jobs.error} retry={() => void jobs.refetch()} /> : !jobs.data ? <Skeleton /> : (
          <>
            <JobTable jobs={jobs.data.items} />
            <Pagination page={page} pageSize={jobs.data.pageSize} total={jobs.data.total} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
