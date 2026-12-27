"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { CircleCheck, KeyRound, RefreshCw, Send, TriangleAlert, Unplug } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Field, Input } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { Card, DemoBadge, Empty, PageHeader, Skeleton, StatusBadge } from "@/components/ui/misc";
import { toast } from "@/components/ui/toast";
import { useAccounts, useCan, useWebsites } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { SharedLogin } from "./shared-login";
import type { Account, FieldSpec, Website } from "@/types";

function ConnectForm({ website, stale, onDone }: { website: Website; stale: Account[]; onDone: () => void }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const connect = useMutation({
    mutationFn: async (body: unknown) => {
      const account = await api<Account>("/accounts", { method: "POST", body });
      // A new password replaces the attempts that did not work.
      if (account.status === "connected") {
        for (const old of stale) await api(`/accounts/${old.id}`, { method: "DELETE" });
      }
      return account;
    },
    onSuccess: (account) => {
      if (account.status === "connected") {
        toast(t("accounts.signedIn", { name: website.name }));
        onDone();
      }
    },
    onSettled: () => client.invalidateQueries(),
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const pick = (specs: FieldSpec[]) => Object.fromEntries(specs.map((s) => [s.name, String(data.get(s.name) ?? "")]).filter(([, v]) => v));
    connect.mutate({ websiteKey: website.key, label: website.name, credentials: pick(website.credentialFields), settings: pick(website.settingFields) });
  };
  return (
    <form onSubmit={submit} autoComplete="off" className="border-t border-line bg-slate-50 px-4 py-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        {[...website.credentialFields, ...website.settingFields].map((f) => (
          <Field key={f.name} label={f.label} required={f.required}>
            {f.kind === "select" ? (
              <Select name={f.name} options={f.options.map((o) => ({ value: o, label: o }))} />
            ) : (
              <Input name={f.name} type={f.kind} required={f.required} autoComplete={f.kind === "password" ? "new-password" : "off"} />
            )}
          </Field>
        ))}
        <Button type="submit" variant="primary" loading={connect.isPending}>{t("accounts.connect")}</Button>
      </div>
      {website.isDemo && <p className="mt-2 text-xs text-amber-700">{t("accounts.demoWarning")}</p>}
      {connect.isPending && <p role="status" className="mt-2 text-xs text-muted">{t("accounts.signingIn", { name: website.name })}</p>}
      {connect.data && connect.data.status !== "connected" && <p role="alert" className="mt-2 text-xs text-error">{connect.data.lastError}</p>}
    </form>
  );
}

type State = "problem" | "connected" | "none";
const FILTERS = ["all", "publish", "connected", "problem", "none"] as const;

function stateOf(accounts: Account[]): State {
  if (!accounts.length) return "none";
  return accounts.some((a) => a.status === "connected") ? "connected" : "problem";
}

/** `site`: the website somebody came here to connect. */
export function Accounts({ statusOnly, site = "" }: { statusOnly?: boolean; site?: string }) {
  const { t, lang } = useI18n();
  const can = useCan();
  const client = useQueryClient();
  const accounts = useAccounts();
  const websites = useWebsites().data?.items;
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [search, setSearch] = useState(site);
  const [open, setOpen] = useState(site);
  const check = useMutation({ mutationFn: (id: string) => api(`/accounts/${id}/check`, { method: "POST" }), onSettled: () => client.invalidateQueries() });
  const remove = useMutation({ mutationFn: (id: string) => api(`/accounts/${id}`, { method: "DELETE" }), onSettled: () => client.invalidateQueries() });
  const edit = !statusOnly && can.manage;

  const rows = (websites ?? []).map((website) => {
    const mine = accounts.data?.items.filter((a) => a.websiteKey === website.key) ?? [];
    return { website, mine, state: stateOf(mine), publish: website.capabilities.includes("create_listing") };
  });
  const matches = (row: (typeof rows)[number], wanted: (typeof FILTERS)[number]) =>
    wanted === "all" || (wanted === "publish" ? row.publish : row.state === wanted);
  // What needs attention first, then what can publish; the simulation goes last.
  const rank = (row: (typeof rows)[number]) =>
    (row.website.isDemo ? 100 : 0) + (row.state === "problem" ? 0 : row.publish ? 1 : row.state === "connected" ? 2 : 3);
  const shown = rows
    .filter((row) => (!statusOnly || row.mine.length) && matches(row, filter))
    .filter((row) => `${row.website.name} ${row.website.key}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => rank(a) - rank(b) || a.website.name.localeCompare(b.website.name));
  const shared = rows.filter((r) => !r.website.isDemo && r.publish && !r.mine.length).map((r) => r.website);

  const tiles = [
    { key: "connected", icon: CircleCheck, tone: "bg-green-50 text-green-700" },
    { key: "problem", icon: TriangleAlert, tone: "bg-red-50 text-red-700" },
    { key: "publish", icon: Send, tone: "bg-blue-50 text-primary" },
  ] as const;

  return (
    <div className="space-y-4">
      <PageHeader title={t(statusOnly ? "nav.connectionStatus" : "nav.accounts")} description={t("accounts.hint")} />
      {!accounts.data || !websites ? <Card><Skeleton /></Card> : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {tiles.map(({ key, icon: Icon, tone }) => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(filter === key ? "all" : key)}
                className={clsx("flex items-center gap-3 rounded-lg border bg-surface p-3 text-left hover:border-slate-300", filter === key ? "border-primary" : "border-line")}>
                <span className={clsx("flex size-10 items-center justify-center rounded-lg", tone)}><Icon className="size-5" aria-hidden /></span>
                <span>
                  <span className="block text-xl font-semibold tabular-nums">{rows.filter((r) => !r.website.isDemo && matches(r, key)).length}</span>
                  <span className="block text-xs text-muted">{t(`accounts.filter_${key}`)}</span>
                </span>
              </button>
            ))}
          </div>

          {edit && shared.length > 1 && <SharedLogin websites={shared} />}

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-3">
              <div className="flex flex-wrap gap-1">
                {FILTERS.map((f) => (
                  <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
                    className={clsx("rounded-full border px-3 py-1 text-xs", filter === f ? "border-primary bg-primary text-white" : "border-line hover:bg-slate-50")}>
                    {t(`accounts.filter_${f}`)}
                  </button>
                ))}
              </div>
              <Input type="search" className="max-w-56" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("accounts.searchSite")} aria-label={t("accounts.searchSite")} />
            </div>
            {!shown.length ? <Empty title={t(statusOnly && !accounts.data.items.length ? "accounts.none" : "accounts.noMatch")} /> : (
              <ul>
                {shown.map(({ website, mine, state, publish }) => (
                  <li key={website.key} className="border-b border-line last:border-0">
                    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <span aria-hidden className={clsx("flex size-9 shrink-0 items-center justify-center rounded-lg font-semibold uppercase",
                        state === "connected" ? "bg-green-50 text-green-700" : state === "problem" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-500")}>
                        {website.name.slice(0, 1)}
                      </span>
                      <div className="min-w-48 flex-1">
                        <p className="flex flex-wrap items-center gap-2 font-medium">
                          {website.name}
                          {website.isDemo && <DemoBadge />}
                          <span className={clsx("rounded-full px-2 py-0.5 text-[11px] font-medium", publish ? "bg-blue-50 text-primary" : "bg-slate-100 text-slate-500")}>
                            {t(publish ? "accounts.canPublish" : "accounts.loginOnly")}
                          </span>
                        </p>
                        {!mine.length && <p className="text-xs text-muted">{t("accounts.notSet")}</p>}
                      </div>
                      {site === website.key && can.edit && state === "connected" && publish && !website.requiresAnswer && (
                        <LinkButton size="sm" href={`/publishing/new?site=${encodeURIComponent(website.key)}`}>
                          {t(website.isTrial ? "websites.try" : "nav.newCampaign")}
                        </LinkButton>
                      )}
                      {edit && state !== "connected" && (
                        <Button size="sm" variant={publish && state === "none" ? "primary" : "secondary"} aria-expanded={open === website.key} onClick={() => setOpen(open === website.key ? "" : website.key)}>
                          <KeyRound className="size-3.5" />{t(state === "problem" ? "accounts.fix" : "accounts.connect")}
                        </Button>
                      )}
                    </div>
                    {mine.map((a) => (
                      <div key={a.id} className="flex flex-wrap items-center gap-2 px-4 pb-3 sm:pl-16">
                        <StatusBadge status={a.status} />
                        {a.label !== website.name && <span className="text-sm">{a.label}</span>}
                        <span className="text-xs text-muted">{t("accounts.lastChecked")} {formatDate(a.lastCheckedAt, lang)}</span>
                        {a.lastError && <span className="w-full text-xs text-error sm:w-auto">{a.lastError}</span>}
                        {can.manage && (
                          <span className="ml-auto flex gap-1">
                            <Button size="sm" loading={check.isPending && check.variables === a.id} onClick={() => check.mutate(a.id)}><RefreshCw className="size-3.5" />{t("accounts.check")}</Button>
                            <Confirm title={t("accounts.disconnectTitle", { label: a.label })} description={t("accounts.disconnectHint")} onConfirm={() => remove.mutate(a.id)}>
                              <Button size="sm" variant="danger"><Unplug className="size-3.5" />{t("accounts.disconnect")}</Button>
                            </Confirm>
                          </span>
                        )}
                      </div>
                    ))}
                    {edit && open === website.key && state !== "connected" && <ConnectForm website={website} stale={mine} onDone={() => setOpen("")} />}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
