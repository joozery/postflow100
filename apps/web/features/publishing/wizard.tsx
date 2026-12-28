"use client";

import { PropertyPhoto } from "@/features/properties/property-photo";
import { useMutation } from "@tanstack/react-query";
import clsx from "clsx";
import { Check, CircleAlert } from "lucide-react";
import { useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Field, Input } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { Card, Checkbox, DemoBadge, Empty, PageHeader, Skeleton, StatusBadge, table } from "@/components/ui/misc";
import { useAccounts, useGet, useWebsites } from "@/hooks/use-api";
import { api, query } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { CatalogSite, Job, Page, Property } from "@/types";
import { JobTable } from "./job-table";
import { ByHand, WebsitePicker } from "./website-picker";

interface Target {
  propertyId: string;
  propertyCode: string;
  propertyTitle: string;
  accountId: string;
  accountLabel: string;
  websiteName: string;
  problems: string[];
  payload: { description?: string; title?: string; price?: number; category?: string; location?: string } | null;
}

const STEPS = ["properties", "websites", "accounts", "fields", "schedule", "preview", "monitor"] as const;

const toggle = (list: string[], id: string, on: boolean) => (on ? [...list, id] : list.filter((i) => i !== id));

// These describe one property, so one answer must never be sent for several.
const PER_PROPERTY = ["siteDescription", "deedType", "sellerType"];

export function Wizard({ initialProperties, initialSite = "" }: { initialProperties: string[]; initialSite?: string }) {
  const { t, lang } = useI18n();
  const [step, setStep] = useState(initialProperties.length ? 1 : 0);
  const [search, setSearch] = useState("");
  const [propertyIds, setPropertyIds] = useState<string[]>(initialProperties);
  // null until touched: then every real website with a connected account is ticked.
  const [pickedKeys, setWebsiteKeys] = useState<string[] | null>(null);
  // Websites the person posts to themselves, by domain.
  const [hand, setHand] = useState<string[]>([]);
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [custom, setCustom] = useState<Record<string, Record<string, string>>>({});
  const [later, setLater] = useState(false);
  const [when, setWhen] = useState("");
  const [name, setName] = useState("");
  const [campaignId, setCampaignId] = useState("");

  const properties = useGet<Page<Property>>(`/properties${query({ q: search, status: "active", pageSize: 100 })}`);
  // Websites that can only be signed in to are connected elsewhere, never published to.
  const sources = useWebsites();
  const websites = (sources.data?.items ?? []).filter((w) =>
    w.capabilities.includes("create_listing") && (!initialSite || w.key === initialSite)
  );
  const catalog = useGet<{ items: CatalogSite[] }>("/websites/catalog", { enabled: !initialSite });
  const accounts = useAccounts().data?.items ?? [];
  const websiteKeys = pickedKeys ?? websites
    .filter((w) => (initialSite || (!w.isDemo && !w.isTrial && !w.usesCredits)) && accounts.some((a) => a.websiteKey === w.key && a.status === "connected"))
    .map((w) => w.key);
  const usable = accounts.filter((a) => websiteKeys.includes(a.websiteKey) && a.status === "connected");
  // Selections of accounts whose website was unticked afterwards do not count.
  const chosen = accountIds.filter((id) => usable.some((a) => a.id === id));
  const campaign = useGet<{ name: string; jobs: Job[] }>(`/campaigns/${campaignId}`, { enabled: !!campaignId, refetch: 2000 });

  const body = () => ({
    propertyIds,
    accountIds: chosen,
    custom: Object.fromEntries(
      Object.entries(custom)
        .filter(([key]) => websiteKeys.includes(key))
        .map(([key, values]) => [key, Object.fromEntries(Object.entries(values).filter(([field, v]) => v && (!PER_PROPERTY.includes(field) || propertyIds.length === 1)))]),
    ),
    // The picker's value has no zone; Date reads it in the browser's local time.
    scheduledAt: later && when ? new Date(when).toISOString() : null,
  });
  const preview = useMutation({
    mutationFn: () => api<{ items: Target[] }>("/campaigns/preview", { method: "POST", body: body() }),
    onSuccess: () => setStep(5),
  });
  const create = useMutation({
    mutationFn: () => api<{ id: string }>("/campaigns", { method: "POST", body: { ...body(), name: name.trim() || t("wizard.defaultName") } }),
    onSuccess: (result) => {
      setCampaignId(result.id);
      setStep(6);
    },
  });

  // With exactly one account per chosen website there is nothing to ask.
  const obvious = websiteKeys.every((key) => usable.filter((a) => a.websiteKey === key).length === 1);
  const next = () => {
    if (step === 1 && !websiteKeys.length) setStep(6); // only websites to post to by hand
    else if (step === 1 && obvious) {
      setAccountIds(usable.map((a) => a.id));
      setStep(3);
    } else setStep(step + 1);
  };

  const problem = (code: string) => {
    const [kind, field] = code.split(":");
    if (kind === "MIN_IMAGES") return t("problem.MIN_IMAGES", { count: field });
    if (kind === "MISSING_FIELD") return t("problem.MISSING_FIELD", { field: t(`property.${field}`) });
    const key = `problem.${code}`;
    return t(key) === key ? code : t(key);
  };

  const ready = [
    propertyIds.length > 0,
    websiteKeys.length + hand.length > 0,
    chosen.length > 0,
    true,
    !later || !!when,
    !!preview.data?.items.some((i) => !i.problems.length),
  ][step];

  const row = "flex items-center gap-3 border-b border-line px-4 py-2 last:border-0";

  return (
    <>
      <PageHeader title={t("nav.newCampaign")} />
      {initialSite && (
        <p className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
          {sources.data && !websites.length ? t("wizard.noAccounts") : t("wizard.singleSite", { site: initialSite })}
          {websites[0]?.isTrial && <strong className="block">{t("wizard.realTrial")}</strong>}
          {websites[0]?.requiresAnswer && <span className="block">{t("wizard.answerNeeded")}</span>}
        </p>
      )}
      <ol className="mb-4 flex flex-wrap gap-2">
        {STEPS.map((key, i) => (
          <li key={key} aria-current={i === step ? "step" : undefined} className={clsx("flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs", i === step ? "border-primary bg-blue-50 font-semibold text-primary" : "border-line bg-surface text-muted")}>
            {i < step ? <Check className="size-3.5 text-success" /> : <span>{i + 1}</span>}
            {t(`wizard.${key}`)}
          </li>
        ))}
      </ol>

      <Card title={t(`wizard.${STEPS[step]}`)}>
        {step === 0 && (
          <>
            <div className="border-b border-line p-3">
              <Input type="search" className="max-w-xs" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("property.search")} aria-label={t("property.search")} />
            </div>
            {!properties.data ? <Skeleton /> : !properties.data.items.length ? (
              <Empty title={t("wizard.noProperties")} action={<LinkButton href="/properties">{t("nav.allProperties")}</LinkButton>} />
            ) : (
              <ul className="max-h-96 overflow-y-auto">
                {properties.data.items.map((p) => (
                  <li key={p.id} className={row}>
                    <Checkbox label={p.code} checked={propertyIds.includes(p.id)} onChange={(v) => setPropertyIds((l) => toggle(l, p.id, v))} />
                    <span className="font-mono text-xs">{p.code}</span>
                    <PropertyPhoto src={p.coverUrl} alt="" className="h-12 w-16 shrink-0 rounded-md object-cover" />
                    <span className="min-w-0 flex-1 truncate">{p.title}</span>
                    <span className="text-muted tabular-nums">{formatPrice(p.listingType === "rent" ? p.rentalPrice : p.salePrice, lang)}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {step === 1 && !initialSite && (!sources.data || !catalog.data ? <Skeleton /> : (
          <WebsitePicker websites={websites} catalog={catalog.data.items} accounts={accounts} keys={websiteKeys} onKeys={setWebsiteKeys} hand={hand} onHand={setHand} />
        ))}

        {step === 1 && initialSite && (
          <ul>
            {websites.map((w) => (
              <li key={w.key} className={row}>
                <Checkbox label={w.name} checked={websiteKeys.includes(w.key)} onChange={(v) => setWebsiteKeys(toggle(websiteKeys, w.key, v))} />
                <span className="flex-1">{w.name}</span>
                {w.isDemo && <DemoBadge />}
              </li>
            ))}
          </ul>
        )}

        {step === 2 && (!usable.length ? (
          <Empty title={t("wizard.noAccounts")} action={<LinkButton href="/integrations/accounts">{t("nav.accounts")}</LinkButton>} />
        ) : (
          <ul>
            {usable.map((a) => (
              <li key={a.id} className={row}>
                <Checkbox label={a.label} checked={accountIds.includes(a.id)} onChange={(v) => setAccountIds((l) => toggle(l, a.id, v))} />
                <span className="flex-1">{a.label} <span className="text-muted">· {websites.find((w) => w.key === a.websiteKey)?.name}</span></span>
                <StatusBadge status={a.status} />
              </li>
            ))}
          </ul>
        ))}

        {step === 3 && websites.filter((w) => websiteKeys.includes(w.key)).map((w) => (
          <fieldset key={w.key} className="grid gap-3 p-4 sm:grid-cols-2">
            <legend className="float-left w-full font-medium">{w.name}</legend>
            {!w.customFields.length && <p className="text-muted">{t("wizard.noFields")}</p>}
            {w.customFields.map((f) => {
              if (PER_PROPERTY.includes(f.name) && propertyIds.length !== 1) return <p key={f.name}>{t(f.name === "siteDescription" ? "wizard.singleDescription" : "wizard.singleField", { field: f.label })}</p>;
              const value = custom[w.key]?.[f.name] ?? "";
              const set = (v: string) => setCustom((c) => ({ ...c, [w.key]: { ...c[w.key], [f.name]: v } }));
              return (
                <Field key={f.name} label={f.label}>
                  {f.name === "siteDescription" ? (
                    <textarea className="w-full rounded-lg border border-line p-3" rows={5} maxLength={500}
                      value={value} onChange={(e) => set(e.target.value)} />
                  ) : f.kind === "select" ? (
                    <Select value={value} onChange={set} options={[{ value: "", label: "—" }, ...f.options.map((o) => ({ value: o, label: o }))]} />
                  ) : (
                    <Input value={value} maxLength={500} onChange={(e) => set(e.target.value)} />
                  )}
                </Field>
              );
            })}
          </fieldset>
        ))}

        {step === 4 && (
          <div className="max-w-md space-y-3 p-4">
            <Field label={t("wizard.campaignName")}><Input value={name} maxLength={120} placeholder={t("wizard.defaultName")} onChange={(e) => setName(e.target.value)} /></Field>
            {[false, true].map((value) => (
              <label key={String(value)} className="flex items-center gap-2">
                <input type="radio" name="when" checked={later === value} onChange={() => setLater(value)} />
                {t(value ? "wizard.later" : "wizard.now")}
              </label>
            ))}
            {later && <Field label={t("wizard.dateTime")}><DateTimePicker value={when} onChange={setWhen} /></Field>}
          </div>
        )}

        {step === 5 && preview.data && (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                <tr>{["job.property", "job.website", "wizard.listingPreview", "wizard.check"].map((k) => <th key={k} className={table.th}>{t(k)}</th>)}</tr>
              </thead>
              <tbody>
                {preview.data.items.map((item) => (
                  <tr key={`${item.propertyId}:${item.accountId}`}>
                    <td className={table.td}><span className="font-mono text-xs">{item.propertyCode}</span><p>{item.propertyTitle}</p></td>
                    <td className={table.td}>{item.websiteName}<p className="text-xs text-muted">{item.accountLabel}</p></td>
                    <td className={table.td}>
                      {item.payload ? (
                        <><p>{item.payload.title}</p>
                          {item.payload.description && <details className="max-w-sm whitespace-normal">
                            <summary className="cursor-pointer text-primary">{t("property.description")}</summary>
                            <p className="whitespace-pre-wrap break-words">{item.payload.description}</p>
                          </details>}<p className="text-xs text-muted">{formatPrice(item.payload.price, lang)} · {item.payload.location}</p></>
                      ) : "—"}
                    </td>
                    <td className={table.td}>
                      {item.problems.length ? (
                        <ul className="text-xs text-error">{item.problems.map((p) => <li key={p} className="flex gap-1"><CircleAlert className="size-3.5 shrink-0" />{problem(p)}</li>)}</ul>
                      ) : <span className="flex items-center gap-1 text-success"><Check className="size-4" />{t("wizard.ready")}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {step === 6 && (!campaignId ? <Empty title={t("wizard.onlyHand")} /> : campaign.data ? <JobTable jobs={campaign.data.jobs} /> : <Skeleton />)}

        <div className="flex justify-between gap-2 border-t border-line p-3">
          {step === 6 ? (<>
            {!campaignId && <Button onClick={() => setStep(1)}>{t("common.back")}</Button>}
            <LinkButton className="ml-auto" href="/publishing/queue">{t("nav.queue")}</LinkButton>
          </>) : (
            <>
              <Button disabled={step === 0} onClick={() => setStep(step - 1)}>{t("common.back")}</Button>
              {step < 4 && <Button variant="primary" disabled={!ready} onClick={next}>{t("common.next")}</Button>}
              {step === 4 && <Button variant="primary" disabled={!ready} loading={preview.isPending} onClick={() => preview.mutate()}>{t("wizard.preview")}</Button>}
              {step === 5 && <Button variant="primary" disabled={!ready} loading={create.isPending} onClick={() => create.mutate()}>{t(later ? "wizard.confirmSchedule" : "wizard.confirm")}</Button>}
            </>
          )}
        </div>
      </Card>
      {step >= 5 && hand.length > 0 && <ByHand propertyIds={propertyIds} domains={hand} />}
    </>
  );
}
