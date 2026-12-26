"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Job } from "@/types";

/** The website's CAPTCHA, typed by a person while the worker waits. */
export function CaptchaAnswer({ job }: { job: Job }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const [answer, setAnswer] = useState("");
  const send = useMutation({
    mutationFn: () => api(`/jobs/${job.id}/challenge`, { method: "POST", body: { answer } }),
    onSettled: () => client.invalidateQueries(),
  });
  if (!job.challenge) return null;
  return (
    <form className="flex flex-col gap-1" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a data URL from the job itself */}
      <img src={job.challenge.image} alt={t("captcha.alt")} className="max-h-20 w-fit max-w-56 rounded border border-line" />
      <div className="flex gap-1">
        <input value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={50} autoComplete="off" aria-label={t("captcha.answer")} placeholder={t("captcha.answer")} className="h-8 w-32 rounded border border-line px-2 text-sm" />
        <Button size="sm" type="submit" loading={send.isPending} disabled={!answer.trim()}>{t("captcha.send")}</Button>
      </div>
      {send.isError && <p className="text-xs text-error">{t("error.CHALLENGE_EXPIRED")}</p>}
    </form>
  );
}
