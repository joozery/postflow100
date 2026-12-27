"use client";

import clsx from "clsx";
import { Ban, ChevronDown, CircleCheck, ExternalLink, FlaskConical, Hourglass, KeyRound, Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { LinkButton } from "@/components/ui/button";
import { Loader } from "@/components/ui/data";
import { Input } from "@/components/ui/form";
import { Card, Empty, PageHeader } from "@/components/ui/misc";
import { useAccounts, useCan } from "@/hooks/use-api";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { CatalogSite, SiteStage } from "@/types";

const STAGES = [
  { key: "ready", icon: CircleCheck, tone: "bg-green-50 text-green-700", bar: "bg-green-600" },
  { key: "testing", icon: FlaskConical, tone: "bg-blue-50 text-primary", bar: "bg-primary" },
  { key: "waiting", icon: Hourglass, tone: "bg-amber-50 text-amber-800", bar: "bg-amber-400" },
  { key: "unavailable", icon: Ban, tone: "bg-slate-100 text-slate-600", bar: "bg-slate-300" },
] as const satisfies { key: SiteStage; icon: unknown; tone: string; bar: string }[];
const SHOWN = 6;

function Site({ site }: { site: CatalogSite }) {
  const { t, lang } = useI18n();
  const can = useCan();
  const accounts = useAccounts().data?.items;
  const mine = accounts?.filter((a) => a.websiteKey === site.key) ?? [];
  const connected = mine.some((a) => a.status === "connected");
  const ready = site.stage === "ready";
  const trial = site.stage === "testing" && site.canTrial;
  const about = [site.reason?.[lang], (ready || trial) && site.maxImages > 0 && t("websites.photos", { count: site.maxImages }), site.stage !== "unavailable" && site.note].filter(Boolean);
  return (
    <li className="-mt-px flex min-h-14 items-center gap-3 border-t border-line px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="font-medium [overflow-wrap:anywhere]">
          {site.domain.split(" / ").map((address, i) => (
            <span key={address}>
              {i > 0 && " / "}
              {site.stage === "unavailable" ? address : <a href={`https://${address}`} target="_blank" rel="noreferrer noopener" aria-label={t("websites.open", { name: address })} className="hover:text-primary hover:underline">
                {address}<ExternalLink className="ml-1 inline size-3 text-muted" aria-hidden />
              </a>}
            </span>
          ))}
        </p>
        {about.map((line) => <p key={String(line)} className="text-xs text-muted">{line}</p>)}
      </div>
      {(ready || trial) && site.key && accounts && (connected && can.edit && trial ? (
        <LinkButton size="sm" href={`/publishing/new?site=${encodeURIComponent(site.key)}`}>
          <FlaskConical className="size-3.5" />{t("websites.try")}
        </LinkButton>
      ) : connected ? (
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-green-700"><CircleCheck className="size-4" aria-hidden />{t("websites.connected")}</span>
      ) : can.manage && (
        <LinkButton size="sm" variant={mine.length ? "secondary" : "primary"} href={`/integrations/accounts?site=${encodeURIComponent(site.key ?? "")}`}>
          <KeyRound className="size-3.5" aria-hidden />{t(mine.length ? "websites.fix" : "websites.connect")}
        </LinkButton>
      ))}
    </li>
  );
}

function Stage({ stage, sites, full }: { stage: (typeof STAGES)[number]; sites: CatalogSite[]; full: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { key, icon: Icon, tone } = stage;
  const long = !full && key !== "ready" && sites.length > SHOWN;
  return (
    <Card className="overflow-hidden">
      <header className="flex items-center gap-3 px-4 py-3">
        <span className={clsx("flex size-9 shrink-0 items-center justify-center rounded-lg", tone)}><Icon className="size-5" aria-hidden /></span>
        <div>
          <h2 className="font-semibold">{t(`websites.stage_${key}`)} <span className="font-normal text-muted tabular-nums">{sites.length}</span></h2>
          <p className="text-xs text-muted">{t(`websites.hint_${key}`)}</p>
        </div>
      </header>
      <ul className="grid border-t border-line lg:grid-cols-2 lg:[&>li:nth-child(even)]:border-l">
        {(long && !open ? sites.slice(0, SHOWN) : sites).map((s) => <Site key={s.domain} site={s} />)}
      </ul>
      {long && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-center gap-1 border-t border-line py-2.5 text-xs font-medium text-primary hover:bg-slate-50">
          {open ? t("websites.showLess") : t("websites.showAll", { count: sites.length })}
          <ChevronDown className={clsx("size-4", open && "rotate-180")} aria-hidden />
        </button>
      )}
    </Card>
  );
}

export function Websites() {
  const { t, lang } = useI18n();
  const [only, setOnly] = useState<SiteStage | null>(null);
  const [q, setQ] = useState("");
  const search = useDeferredValue(q.trim().toLowerCase());
  return (
    <>
      <PageHeader
        title={t("nav.websites")}
        description={t("websites.hint")}
        actions={<LinkButton href="/integrations/accounts"><KeyRound className="size-4" aria-hidden />{t("websites.accounts")}</LinkButton>}
      />
      <Loader<{ checkedAt: string; items: CatalogSite[] }> path="/websites/catalog">
        {({ checkedAt, items }) => {
          const found = items.filter((s) => `${s.domain} ${s.reason?.[lang] ?? ""} ${s.note}`.toLowerCase().includes(search));
          const groups = STAGES.filter((s) => !only || s.key === only)
            .map((stage) => ({ stage, sites: found.filter((s) => s.stage === stage.key) }))
            .filter((g) => g.sites.length);
          return (
            <div className="space-y-4">
              <Card className="overflow-hidden">
                <div aria-hidden className="flex h-2 gap-0.5">
                  {STAGES.map(({ key, bar }) => <span key={key} className={bar} style={{ flexGrow: items.filter((s) => s.stage === key).length }} />)}
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4">
                  {STAGES.map(({ key, bar }) => (
                    <button
                      key={key} type="button" aria-pressed={only === key} onClick={() => setOnly(only === key ? null : key)}
                      className={clsx("px-4 py-3 text-left", only === key ? "bg-blue-50" : "hover:bg-slate-50")}
                    >
                      <span className="block text-2xl font-semibold tabular-nums">{items.filter((s) => s.stage === key).length}</span>
                      <span className="flex items-center gap-1.5 text-xs text-muted"><i aria-hidden className={clsx("size-2 rounded-full", bar)} />{t(`websites.stage_${key}`)}</span>
                    </button>
                  ))}
                </div>
              </Card>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative w-full sm:max-w-xs">
                  <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted" aria-hidden />
                  <Input type="search" className="pl-8" maxLength={100} placeholder={t("websites.search")} aria-label={t("websites.search")} value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                <p className="text-xs text-muted">{t("websites.updated", { date: formatDate(checkedAt, lang, false) })}</p>
              </div>
              {groups.length ? groups.map(({ stage, sites }) => <Stage key={stage.key} stage={stage} sites={sites} full={!!only || !!search} />)
                : <Card><Empty title={t("websites.noMatch")} /></Card>}
            </div>
          );
        }}
      </Loader>
    </>
  );
}
