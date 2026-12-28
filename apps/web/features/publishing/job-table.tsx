"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, FileText, RotateCcw, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Empty, Progress, StatusBadge, table } from "@/components/ui/misc";
import { useCan } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatDate, formatDuration } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { CaptchaAnswer } from "./captcha";
import type { Job, JobStatus } from "@/types";

export const RUNNING: JobStatus[] = ["processing", "authenticating", "uploading_images", "publishing"];
const DONE: JobStatus[] = ["success", "failed", "cancelled"];

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

export function JobActions({ job, showLog = true }: { job: Job; showLog?: boolean }) {
  const { t } = useI18n();
  const can = useCan();
  const client = useQueryClient();
  const action = useMutation({
    mutationFn: (name: string) => api(`/jobs/${job.id}/${name}`, { method: "POST" }),
    onSettled: () => client.invalidateQueries(),
  });
  return (
    <div className="flex items-center gap-1">
      {can.edit && job.status === "verification_required" && !job.challenge && (
        <Confirm title={t("job.verifyTitle")} description={t("job.verifyHint")} onConfirm={() => action.mutate("verify-complete")}>
          <Button size="sm"><ShieldCheck className="size-3.5" />{t("job.verified")}</Button>
        </Confirm>
      )}
      {can.edit && (job.status === "failed" || job.status === "cancelled") && (
        <Button size="sm" onClick={() => action.mutate("retry")} loading={action.isPending}><RotateCcw className="size-3.5" />{t(job.mustCheckByHand ? "job.checkAgain" : "common.retry")}</Button>
      )}
      {can.edit && job.status === "failed" && job.errorCode === "SUBMISSION_UNCERTAIN" && (
        <Confirm title={t("job.notPublishedTitle")} description={t("job.notPublishedHint")} onConfirm={() => action.mutate("not-published")}>
          <Button size="sm" variant={job.awaitsApproval ? "ghost" : "primary"}>{t("job.notPublished")}</Button>
        </Confirm>
      )}
      {can.edit && !DONE.includes(job.status) && !job.cancelRequested && (
        <Confirm title={t("job.cancelTitle")} onConfirm={() => action.mutate("cancel")}>
          <Button size="sm" variant="ghost" aria-label={t("job.cancel")}><X className="size-3.5" /></Button>
        </Confirm>
      )}
      {job.publishedUrl && (
        <a href={job.publishedUrl} target="_blank" rel="noreferrer" className="rounded p-1 text-primary hover:bg-slate-100" aria-label={t("job.openUrl")}>
          <ExternalLink className="size-4" />
        </a>
      )}
      {showLog && <LinkButton size="sm" variant="ghost" href={`/jobs/${job.id}`} aria-label={t("job.viewLog")}><FileText className="size-3.5" /></LinkButton>}
    </div>
  );
}

export function JobTable({ jobs }: { jobs: Job[] }) {
  const { t, lang } = useI18n();
  const now = useNow(jobs.some((j) => RUNNING.includes(j.status)));
  if (!jobs.length) return <Empty />;
  return (
    <div className={table.wrap}>
      <table className={table.table}>
        <thead>
          <tr>
            {["job.property", "job.website", "common.status", "property.progress", "job.time", "job.message", "common.actions"].map((k) => (
              <th key={k} className={table.th}>{t(k)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {jobs.map((job) => (
            <tr key={job.id}>
              <td className={table.td}>
                <Link href={`/properties/${job.propertyId}`} className="font-mono text-xs hover:text-primary">{job.propertyCode}</Link>
                <p className="line-clamp-1 max-w-48">{job.propertyTitle}</p>
              </td>
              <td className={table.td}>
                <p>{job.websiteName}</p>
                <p className="text-xs text-muted">{job.accountLabel} · {t(`action.${job.action}`)}</p>
              </td>
              <td className={table.td}><StatusBadge status={job.status} /></td>
              <td className={table.td}>
                <div className="w-28">
                  <Progress value={job.progress} label={t("property.progress")} />
                  <span className="text-xs text-muted tabular-nums">{job.progress}%</span>
                </div>
              </td>
              <td className={`${table.td} text-xs whitespace-nowrap text-muted`}>
                {job.status === "scheduled" ? formatDate(job.scheduledAt, lang) : formatDuration(job.startedAt, job.finishedAt, now)}
              </td>
              <td className={table.td}>
                <p className={`max-w-64 text-xs ${job.status === "failed" && !job.awaitsApproval ? "text-error" : "text-muted"}`}>{job.awaitsApproval ? t("job.awaitsApproval") : job.message}</p>
                {job.challenge && <div className="mt-1"><CaptchaAnswer job={job} /></div>}
              </td>
              <td className={table.td}><JobActions job={job} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
