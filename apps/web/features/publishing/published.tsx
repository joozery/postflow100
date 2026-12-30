"use client";

import { ArrowUpToLine, ChevronDown, ExternalLink, FileDown, FileSpreadsheet, ImageUp, RefreshCw, Search, Trash2 } from "lucide-react";
import clsx from "clsx";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Loader } from "@/components/ui/data";
import { Input } from "@/components/ui/form";
import { Card, Empty, PageHeader, Pagination } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { PropertyPhoto } from "@/features/properties/property-photo";
import { useAction } from "@/hooks/use-action";
import { useCan } from "@/hooks/use-api";
import { api, download, query } from "@/lib/api";
import { formatDate, formatNumber, formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Listing, Page, PublishedProperty, PublishedSummary } from "@/types";

const SHOWN = 5;

function useReport(kind: "pdf" | "xlsx") {
  const { lang } = useI18n();
  return useAction((filters: { q?: string; website?: string; propertyId?: string; name?: string }) => {
    const { name, ...rest } = filters;
    const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });
    return download(`/listings/${kind === "pdf" ? "report" : "export"}${query({ ...rest, lang })}`, `100web-${name ?? "listings"}-${day}.${kind}`);
  });
}

function Row({ listing, wide }: { listing: Listing; wide: boolean }) {
  const { t, lang } = useI18n();
  const can = useCan();
  const act = useAction((action: string) => api(`/listings/${listing.id}/actions`, { method: "POST", body: { action } }));
  const auto = useAction((enabled: boolean) => api(`/listings/${listing.id}/auto-renew`, { method: "PUT", body: { enabled } }));
  const has = (action: string) => listing.actions.some((a) => a === action);
  const icon = "size-8 px-0 text-muted hover:text-text";
  return (
    <li className={clsx("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 hover:bg-slate-50/70", wide ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_12.5rem_13.5rem]" : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_12.5rem]")}>
      <div className="min-w-0">
        <a href={listing.url} target="_blank" rel="noreferrer" title={t("published.open")} className="inline-flex max-w-full items-center gap-1.5 font-medium text-primary hover:underline">
          <span className="truncate">{listing.websiteName}</span>
          <ExternalLink className="size-3.5 shrink-0" aria-hidden />
        </a>
        <p className="truncate text-xs text-muted">{listing.accountLabel}</p>
      </div>
      <p className="hidden truncate text-xs text-muted lg:block" title={listing.url}>{listing.shownUrl}</p>
      <div className="col-start-1 text-xs text-muted lg:col-start-auto">
        <p>{t("published.at")} {formatDate(listing.publishedAt, lang)}</p>
        {listing.renewedAt && <p>{t("published.renewed")} {formatDate(listing.renewedAt, lang)}</p>}
      </div>
      {listing.actions.length > 0 && <div className="col-start-2 row-span-2 row-start-1 flex flex-wrap items-center justify-end gap-x-2 lg:col-start-auto lg:row-span-1 lg:row-start-auto">
        {has("renew") && (
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs has-disabled:cursor-default">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={!!listing.autoRenew}
              disabled={!can.edit || auto.isPending}
              onChange={(e) => auto.mutate(e.target.checked)}
            />
            {t("published.auto")}
          </label>
        )}
        {can.edit && has("update") && (
          <Button size="sm" variant="ghost" className={icon} title={t("action.update")} aria-label={`${t("action.update")} ${listing.websiteName}`} disabled={act.isPending} onClick={() => act.mutate("update")}>
            <RefreshCw className="size-4" />
          </Button>
        )}
        {can.edit && has("renew") && (
          <Button size="sm" variant="ghost" className={icon} title={t("action.renew")} aria-label={`${t("action.renew")} ${listing.websiteName}`} disabled={act.isPending} onClick={() => act.mutate("renew")}>
            <ArrowUpToLine className="size-4" />
          </Button>
        )}
        {can.edit && has("delete") && (
          <Confirm title={t("published.removeTitle", { code: listing.propertyCode })} description={listing.websiteName} onConfirm={() => act.mutate("delete")}>
            <Button size="sm" variant="ghost" className="size-8 px-0 text-muted hover:bg-red-50 hover:text-error" title={t("action.delete")} aria-label={`${t("action.delete")} ${listing.websiteName}`} disabled={act.isPending}>
              <Trash2 className="size-4" />
            </Button>
          </Confirm>
        )}
      </div>}
    </li>
  );
}

function PropertyCard({ property, website, alone }: { property: PublishedProperty; website: string; alone: boolean }) {
  const { t, lang } = useI18n();
  const report = useReport("pdf");
  const sheet = useReport("xlsx");
  const [open, setOpen] = useState(alone);
  const { listings } = property;
  const shown = open ? listings : listings.slice(0, SHOWN);
  const place = [property.district, property.province].filter(Boolean).join(", ");
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
        <PropertyPhoto src={property.coverUrl} alt="" className="h-16 w-[88px] shrink-0 rounded-lg object-cover" />
        <div className="min-w-0 flex-1 basis-40">
          <Link href={`/properties/${property.propertyId}`} className="line-clamp-2 font-semibold hover:text-primary">{property.title || "—"}</Link>
          <p className="mt-0.5 text-xs text-muted">
            <span className="font-mono">{property.code}</span>
            {property.price ? <> · <span className="tabular-nums">{formatPrice(property.price, lang)}{property.listingType === "rent" && ` ${t("property.perMonth")}`}</span></> : null}
            {place && <> · {place}</>}
          </p>
        </div>
        <span className="rounded border border-green-200 bg-green-50 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-green-700">
          {t("published.onWebsites", { count: new Set(listings.map((l) => l.websiteName)).size })}
        </span>
        <Button size="sm" loading={report.isPending} aria-label={t("published.reportFor", { code: property.code })} onClick={() => report.mutate({ propertyId: property.propertyId, website, name: property.code })}>
          {!report.isPending && <FileDown className="size-4" aria-hidden />}PDF
        </Button>
        <Button size="sm" loading={sheet.isPending} aria-label={t("published.excelFor", { code: property.code })} onClick={() => sheet.mutate({ propertyId: property.propertyId, website, name: property.code })}>
          {!sheet.isPending && <FileSpreadsheet className="size-4" aria-hidden />}Excel
        </Button>
      </div>
      <ul>{shown.map((l) => <Row key={l.id} listing={l} wide={listings.some((x) => x.actions.length > 0)} />)}</ul>
      {listings.length > SHOWN && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-center gap-1 border-t border-line py-2 text-xs font-medium text-primary hover:bg-slate-50">
          {open ? t("published.showLess") : t("published.showAll", { count: listings.length })}
          <ChevronDown className={`size-4 ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
      )}
    </Card>
  );
}

export function Published() {
  const { t, lang } = useI18n();
  const can = useCan();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [website, setWebsite] = useState("");
  const search = useDeferredValue(q.trim());
  const report = useReport("pdf");
  const sheet = useReport("xlsx");
  const auto = useAction((enabled: boolean) => api("/listings/auto-renew", { method: "PUT", body: { enabled } }));
  return (
    <>
      <PageHeader
        title={t("nav.published")}
        description={t("published.description")}
        actions={<>
          {can.manage && <LinkButton href="/settings"><ImageUp className="size-4" aria-hidden />{t("published.logo")}</LinkButton>}
          <Button loading={sheet.isPending} onClick={() => sheet.mutate({ q: q.trim(), website })}>
            {!sheet.isPending && <FileSpreadsheet className="size-4" aria-hidden />}{t("published.excel")}
          </Button>
          <Button variant="primary" loading={report.isPending} onClick={() => report.mutate({ q: q.trim(), website })}>
            {!report.isPending && <FileDown className="size-4" aria-hidden />}{t("published.report")}
          </Button>
        </>}
      />
      <Loader<Page<PublishedProperty> & { summary: PublishedSummary }> path={`/listings/by-property${query({ page, q: search, website })}`}>
        {({ items, total, pageSize, summary }) => (
          <div className="space-y-4">
            <dl className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-3">
              {([["kpiListings", summary.listings], ["kpiProperties", summary.properties], ["kpiWebsites", summary.websites.length], ["kpiAuto", summary.autoRenew]] as const).filter(([key]) => key !== "kpiAuto" || summary.renewable > 0).map(([key, value]) => (
                <div key={key} className="rounded-lg border border-line bg-surface px-4 py-3">
                  <dt className="text-xs text-muted">{t(`published.${key}`)}</dt>
                  <dd className="text-2xl font-semibold">
                    {formatNumber(value, lang)}
                    {key === "kpiAuto" && <span className="ml-1.5 text-xs font-normal text-muted">{t("published.ofRenewable", { total: summary.renewable })}</span>}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-48 flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted" aria-hidden />
                <Input type="search" className="pl-8" maxLength={100} placeholder={t("published.search")} aria-label={t("published.search")} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
              </div>
              <Select
                aria-label={t("job.website")}
                className="w-auto max-w-60"
                value={website}
                onChange={(next) => { setWebsite(next); setPage(1); }}
                options={[{ value: "", label: t("published.allWebsites") }, ...summary.websites.map((w) => ({ value: w.key, label: `${w.name} (${w.count})` }))]}
              />
              {can.edit && summary.renewable > 0 && (
                <div className="flex flex-wrap items-center gap-2 sm:ml-auto" title={t("published.autoHint")}>
                  <Button loading={auto.isPending} disabled={summary.autoRenew === summary.renewable} onClick={() => auto.mutate(true)}>{t("published.autoAll")}</Button>
                  <Button disabled={!summary.autoRenew || auto.isPending} onClick={() => auto.mutate(false)}>{t("published.autoNone")}</Button>
                </div>
              )}
            </div>

            {items.length ? items.map((p) => <PropertyCard key={p.propertyId} property={p} website={website} alone={total === 1} />)
              : <Card><Empty title={t(summary.listings ? "published.noMatch" : "published.none")} /></Card>}
            {total > pageSize && <Card><Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} /></Card>}
          </div>
        )}
      </Loader>
    </>
  );
}
