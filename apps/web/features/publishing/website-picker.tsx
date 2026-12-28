"use client";

import clsx from "clsx";
import { KeyRound } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, Checkbox, DemoBadge } from "@/components/ui/misc";
import { FacebookPost } from "@/features/properties/facebook-post";
import { useCan, useGet } from "@/hooks/use-api";
import { useI18n } from "@/lib/i18n";
import type { Account, CatalogSite, Property, Website } from "@/types";
import { sortSites, siteUrl } from "./sites";

/** Every website a listing can go to: posted by the system, or by the person at the end. */
export function WebsitePicker({ websites, catalog, accounts, keys, onKeys, hand, onHand }: {
  websites: Website[];
  catalog: CatalogSite[];
  accounts: Account[];
  keys: string[];
  onKeys: (keys: string[]) => void;
  hand: string[];
  onHand: (domains: string[]) => void;
}) {
  const { t, lang } = useI18n();
  const can = useCan();
  const { ready, trial, unconnected, byHand } = sortSites(websites, catalog, accounts);
  const list = "grid sm:grid-cols-2 lg:grid-cols-3";
  const item = "flex min-h-11 items-center gap-3 border-b border-line px-4 py-2";
  const badge = "shrink-0 rounded border px-1.5 text-xs whitespace-nowrap";

  const head = (title: string, hint: string, ids: string[], chosen: string[], change: (next: string[]) => void) => {
    const all = ids.length > 0 && ids.every((id) => chosen.includes(id));
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-slate-50 px-4 py-2">
        <div className="min-w-0">
          <h3 className="font-medium">{title} <span className="font-normal text-muted tabular-nums">{ids.filter((id) => chosen.includes(id)).length}/{ids.length}</span></h3>
          <p className="text-xs text-muted">{hint}</p>
        </div>
        {ids.length > 0 && (
          <Button size="sm" aria-label={`${t(all ? "wizard.none" : "wizard.all")} ${title}`} onClick={() => change(all ? chosen.filter((id) => !ids.includes(id)) : [...new Set([...chosen, ...ids])])}>
            {t(all ? "wizard.none" : "wizard.all")}
          </Button>
        )}
      </div>
    );
  };
  const auto = (w: Website) => (
    <li key={w.key} className={item}>
      <Checkbox label={w.name} checked={keys.includes(w.key)} onChange={(on) => onKeys(on ? [...keys, w.key] : keys.filter((k) => k !== w.key))} />
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{w.name.replace(" (ทดลอง)", "")}</span>
      {w.usesCredits && <span className={clsx(badge, "border-amber-200 bg-amber-50 text-amber-800")}>{t("wizard.credits")}</span>}
      {w.requiresAnswer && <span className={clsx(badge, "border-blue-200 bg-blue-50 text-primary")}>{t("wizard.answer")}</span>}
      {w.isDemo && <DemoBadge />}
    </li>
  );
  // Never ticked in bulk: demos post nothing, and credits are the person's money.
  const bulk = (sites: Website[]) => sites.filter((w) => !w.isDemo && !w.usesCredits).map((w) => w.key);
  const everything = [...bulk(ready), ...bulk(trial)];
  const domains = byHand.map((s) => s.domain);
  const allOn = everything.every((k) => keys.includes(k)) && domains.every((d) => hand.includes(d));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <p className="text-sm" role="status">{t("wizard.chosen", { auto: keys.length, hand: hand.length })}</p>
        <Button size="sm" variant="primary" onClick={() => { onKeys(allOn ? [] : [...new Set([...keys, ...everything])]); onHand(allOn ? [] : domains); }}>
          {t(allOn ? "wizard.noneAll" : "wizard.allAll")}
        </Button>
      </div>
      {head(t("wizard.groupReady"), t("wizard.groupReadyHint"), bulk(ready), keys, onKeys)}
      <ul className={list}>{ready.map(auto)}</ul>
      {trial.length > 0 && <>
        {head(t("wizard.groupTrial"), t("wizard.groupTrialHint"), bulk(trial), keys, onKeys)}
        <ul className={list}>{trial.map(auto)}</ul>
      </>}
      {unconnected.length > 0 && <>
        <div className="border-b border-line bg-slate-50 px-4 py-2">
          <h3 className="font-medium">{t("wizard.groupConnect")} <span className="font-normal text-muted tabular-nums">{unconnected.length}</span></h3>
          <p className="text-xs text-muted">{t("wizard.groupConnectHint")}</p>
        </div>
        <ul className={list}>
          {unconnected.map((w) => (
            <li key={w.key} className={item}>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{w.name.replace(" (ทดลอง)", "")}</span>
              {can.manage && <LinkButton size="sm" href={`/integrations/accounts?site=${encodeURIComponent(w.key)}`}><KeyRound className="size-3.5" aria-hidden />{t("websites.connect")}</LinkButton>}
            </li>
          ))}
        </ul>
      </>}
      {byHand.length > 0 && <>
        {head(t("wizard.groupHand"), t("wizard.groupHandHint"), domains, hand, onHand)}
        <ul className={list}>
          {byHand.map((s) => (
            <li key={s.domain} className={item}>
              <Checkbox label={s.domain} checked={hand.includes(s.domain)} onChange={(on) => onHand(on ? [...hand, s.domain] : hand.filter((d) => d !== s.domain))} />
              <div className="min-w-0 flex-1">
                <p className="[overflow-wrap:anywhere]">{s.domain}</p>
                {s.reason && <p className="text-xs text-muted">{s.reason[lang]}</p>}
              </div>
            </li>
          ))}
        </ul>
      </>}
    </div>
  );
}

function HandProperty({ id, sites }: { id: string; sites: (readonly [string, string])[] }) {
  const property = useGet<Property>(`/properties/${id}`).data;
  if (!property) return null;
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5 last:border-0">
      <span className="font-mono text-xs">{property.code}</span>
      <span className="min-w-0 flex-1 basis-40 truncate">{property.title}</span>
      <FacebookPost property={property} sites={sites} />
    </li>
  );
}

/** What is left for the person: the prepared text and photos, and the websites to paste them in. */
export function ByHand({ propertyIds, domains }: { propertyIds: string[]; domains: string[] }) {
  const { t } = useI18n();
  const sites = domains.map((d) => [d, siteUrl(d)] as const);
  return (
    <Card className="mt-4" title={t("wizard.handTitle", { count: domains.length })}>
      <p className="border-b border-line px-4 py-2.5 text-sm text-muted">{t("wizard.handHint")}</p>
      <ul>{propertyIds.map((id) => <HandProperty key={id} id={id} sites={sites} />)}</ul>
    </Card>
  );
}
