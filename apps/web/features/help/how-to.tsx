"use client";

import { ArrowRight, Info, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Card, PageHeader, StatusBadge } from "@/components/ui/misc";
import { useI18n } from "@/lib/i18n";
import { GUIDE } from "./content";

export function HowTo() {
  const { t, lang } = useI18n();
  const guide = GUIDE[lang];
  return (
    <div className="max-w-4xl">
      <PageHeader title={t("nav.howTo")} description={guide.intro} />
      <p className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        <Info className="mt-0.5 size-4 shrink-0" />{guide.notice}
      </p>

      <h2 className="mt-6 mb-3 font-semibold">{guide.stepsTitle}</h2>
      <ol className="space-y-3">
        {guide.steps.map((step, index) => (
          <li key={step.title}>
            <Card className="flex gap-4 p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-white" aria-hidden>{index + 1}</span>
              <div className="min-w-0">
                <h3 className="font-semibold">{step.title}</h3>
                <ul className="mt-1 list-disc pl-5 text-sm text-muted">
                  {step.points.map((point) => <li key={point}>{point}</li>)}
                </ul>
                <Link href={step.link.href} className="mt-2 inline-flex items-center gap-1 text-sm text-primary hover:underline">
                  {step.link.label}<ArrowRight className="size-3.5" />
                </Link>
              </div>
            </Card>
          </li>
        ))}
      </ol>

      <Card className="mt-6 p-4">
        <h2 className="mb-3 font-semibold">{guide.statusTitle}</h2>
        <dl className="grid gap-2 text-sm sm:grid-cols-[11rem_1fr]">
          {guide.statuses.map(([status, meaning]) => (
            <div key={status} className="contents">
              <dt><StatusBadge status={status} /></dt>
              <dd className="text-muted">{meaning}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="mt-4 p-4">
        <h2 className="mb-2 flex items-center gap-2 font-semibold"><ShieldAlert className="size-4 text-amber-600" />{guide.captchaTitle}</h2>
        <ul className="list-disc pl-5 text-sm text-muted">
          {guide.captcha.map((point) => <li key={point}>{point}</li>)}
        </ul>
      </Card>

      <Card className="mt-4 p-4">
        <h2 className="mb-2 font-semibold">{guide.faqTitle}</h2>
        {guide.faq.map(([question, answer]) => (
          <details key={question} className="border-t border-line py-2 first-of-type:border-t-0">
            <summary className="cursor-pointer text-sm font-medium">{question}</summary>
            <p className="mt-1 text-sm text-muted">{answer}</p>
          </details>
        ))}
      </Card>
    </div>
  );
}
