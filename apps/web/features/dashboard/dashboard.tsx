"use client";

import { Plus, Send } from "lucide-react";
import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { Card, Empty, ErrorState, PageHeader, Progress, Skeleton, StatusBadge } from "@/components/ui/misc";
import { PropertyTable } from "@/features/properties/property-table";
import { useCan, useGet } from "@/hooks/use-api";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Dashboard, Job } from "@/types";
import { ActivityChart } from "./lazy-activity-chart";

function JobRow({ job, when }: { job: Job; when?: boolean }) {
  const { lang } = useI18n();
  return (
    <li className="border-b border-line px-4 py-2 last:border-0">
      <Link href={`/jobs/${job.id}`} className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate"><span className="font-mono text-xs">{job.propertyCode}</span> → {job.accountLabel}</span>
        <StatusBadge status={job.status} />
      </Link>
      {when ? <p className="text-xs text-muted">{formatDate(job.scheduledAt, lang)}</p> : <Progress value={job.progress} label={job.propertyCode} />}
    </li>
  );
}

export function DashboardPage() {
  const { t, lang } = useI18n();
  const can = useCan();
  const dashboard = useGet<Dashboard>("/dashboard", { refetch: 10_000 });
  const data = dashboard.data;
  return (
    <div className="space-y-4">
      <PageHeader
        title={t("nav.dashboard")}
        actions={can.edit && (
          <>
            <LinkButton href="/publishing/new"><Send className="size-4" />{t("dashboard.quickPublish")}</LinkButton>
            <LinkButton variant="primary" href="/properties/new"><Plus className="size-4" />{t("nav.createProperty")}</LinkButton>
          </>
        )}
      />
      {dashboard.isError ? <ErrorState error={dashboard.error} retry={() => void dashboard.refetch()} /> : !data ? <Skeleton rows={8} /> : (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
            {Object.entries(data.kpis).map(([key, value]) => (
              <div key={key} className="rounded-lg border border-line bg-surface px-4 py-3">
                <dt className="text-xs text-muted">{t(`kpi.${key}`)}</dt>
                <dd className="text-2xl font-semibold">{formatNumber(value, lang)}</dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-4 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2"><ActivityChart data={data.chart} /></div>
            <Card title={t("dashboard.progress")}>
              {data.activeJobs.length ? <ul>{data.activeJobs.map((j) => <JobRow key={j.id} job={j} />)}</ul> : <Empty title={t("dashboard.noJobs")} />}
            </Card>
          </div>
          <PropertyTable compact />
          <div className="grid gap-4 lg:grid-cols-3">
            <Card title={t("nav.connectionStatus")}>
              {data.accounts.length ? (
                <ul>
                  {data.accounts.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2 border-b border-line px-4 py-2 last:border-0">
                      <span className="truncate">{a.label}</span><StatusBadge status={a.status} />
                    </li>
                  ))}
                </ul>
              ) : <Empty action={<LinkButton size="sm" href="/integrations/accounts">{t("nav.accounts")}</LinkButton>} />}
            </Card>
            <Card title={t("dashboard.upcoming")}>
              {data.upcoming.length ? <ul>{data.upcoming.map((j) => <JobRow key={j.id} job={j} when />)}</ul> : <Empty />}
            </Card>
            <Card title={t("dashboard.activity")}>
              {data.activity.length ? (
                <ul>
                  {data.activity.map((a) => (
                    <li key={a.id} className="border-b border-line px-4 py-2 last:border-0">
                      <p className="truncate">{a.userName} · <span className="font-mono text-xs">{a.action}</span> {a.target}</p>
                      <p className="text-xs text-muted">{formatDate(a.createdAt, lang)}</p>
                    </li>
                  ))}
                </ul>
              ) : <Empty />}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
