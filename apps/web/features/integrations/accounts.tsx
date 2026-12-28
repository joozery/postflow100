"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { CircleCheck, CircleDashed, KeyRound, Layers, RefreshCw, Search, ShieldCheck, TriangleAlert, Unplug, Users } from "lucide-react";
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
    <form onSubmit={submit} autoComplete="off" className="border-t border-line bg-slate-50 px-4 py-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end lg:max-w-4xl">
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

// What needs attention first. `bar` is the group's share of the strip on top.
const GROUPS = [
  { key: "problem", icon: TriangleAlert, tone: "bg-red-50 text-red-700", bar: "bg-red-500" },
  { key: "connected", icon: CircleCheck, tone: "bg-green-50 text-green-700", bar: "bg-green-600" },
  { key: "none", icon: CircleDashed, tone: "bg-slate-100 text-slate-600", bar: "bg-slate-300" },
] as const satisfies { key: State; icon: unknown; tone: string; bar: string }[];

function stateOf(accounts: Account[]): State {
  if (!accounts.length) return "none";
  return accounts.some((a) => a.status === "connected") ? "connected" : "problem";
}

const siteName = (website: Website) => website.name.replace(" (ทดลอง)", "");

function SiteTitle({ website, state }: { website: Website; state: State }) {
  const { t } = useI18n();
  const badge = "rounded border px-1.5 text-xs font-normal whitespace-nowrap";
  const tone = GROUPS.find((g) => g.key === state)?.tone;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span aria-hidden className={clsx("flex size-9 shrink-0 items-center justify-center rounded-lg font-semibold uppercase", tone)}>{website.name.slice(0, 1)}</span>
      <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 font-medium [overflow-wrap:anywhere]">
        {siteName(website)}
        {website.isDemo && <DemoBadge />}
        {website.isTrial && <span className={clsx(badge, "border-blue-200 bg-blue-50 text-primary")}>{t("websites.stage_testing")}</span>}
        {!website.capabilities.includes("create_listing") && <span className={clsx(badge, "border-line bg-slate-50 text-muted")}>{t("accounts.loginOnly")}</span>}
      </p>
    </div>
  );
}

function AccountLine({ account, website, manage }: { account: Account; website: Website; manage: boolean }) {
  const { t, lang } = useI18n();
  const client = useQueryClient();
  const done = { onSettled: () => client.invalidateQueries() };
  const check = useMutation({ mutationFn: () => api(`/accounts/${account.id}/check`, { method: "POST" }), ...done });
  const remove = useMutation({ mutationFn: () => api(`/accounts/${account.id}`, { method: "DELETE" }), ...done });
  const named = ![website.name, website.key].includes(account.label);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <div className="min-w-0 flex-1 basis-44">
        <p className="flex flex-wrap items-center gap-2">
          <StatusBadge status={account.status} />
          {named && <span className="text-sm [overflow-wrap:anywhere]">{account.label}</span>}
        </p>
        {account.lastError && account.status !== "connected" && <p className="mt-1 text-xs text-error [overflow-wrap:anywhere]">{account.lastError}</p>}
      </div>
      <p className="w-44 text-xs text-muted">{account.lastCheckedAt ? <>{t("accounts.lastChecked")}<br />{formatDate(account.lastCheckedAt, lang)}</> : t("accounts.neverChecked")}</p>
      {manage && (
        <div className="flex gap-1">
          <Button size="sm" loading={check.isPending} aria-label={`${t("accounts.check")} ${account.label}`} onClick={() => check.mutate()}>
            {!check.isPending && <RefreshCw className="size-3.5" aria-hidden />}{t("accounts.check")}
          </Button>
          <Confirm title={t("accounts.disconnectTitle", { label: account.label })} description={t("accounts.disconnectHint")} onConfirm={() => remove.mutate()}>
            <Button size="sm" variant="ghost" className="w-7 px-0 text-muted hover:bg-red-50 hover:text-error" disabled={remove.isPending} title={t("accounts.disconnect")} aria-label={`${t("accounts.disconnect")} ${account.label}`}>
              <Unplug className="size-4 shrink-0" aria-hidden />
            </Button>
          </Confirm>
        </div>
      )}
    </div>
  );
}

/** `site`: the website somebody came here to connect. */
export function Accounts({ statusOnly, site = "" }: { statusOnly?: boolean; site?: string }) {
  const { t } = useI18n();
  const can = useCan();
  const accounts = useAccounts();
  const websites = useWebsites().data?.items;
  const [filter, setFilter] = useState<State | null>(null);
  const [search, setSearch] = useState(site);
  const [open, setOpen] = useState(site);
  const [sharing, setSharing] = useState(false);
  const edit = !statusOnly && can.manage;

  const rows = (websites ?? []).map((website) => {
    const mine = accounts.data?.items.filter((a) => a.websiteKey === website.key) ?? [];
    return { website, mine, state: stateOf(mine), publish: website.capabilities.includes("create_listing") };
  }).filter((row) => !statusOnly || row.mine.length);
  // Proven websites first, then trials, then sign-in only; the simulation goes last.
  const rank = ({ website, publish }: (typeof rows)[number]) => (website.isDemo ? 3 : !publish ? 2 : website.isTrial ? 1 : 0);
  const found = rows
    .filter((row) => `${row.website.name} ${row.website.key}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => rank(a) - rank(b) || a.website.name.localeCompare(b.website.name));
  const tiles = GROUPS.filter((g) => !statusOnly || g.key !== "none")
    .map((g) => ({ ...g, count: rows.filter((r) => r.state === g.key).length }));
  const groups = tiles.filter((g) => !filter || g.key === filter)
    .map((g) => ({ ...g, rows: found.filter((r) => r.state === g.key) }))
    .filter((g) => g.rows.length);
  const shared = rows.filter((r) => !r.website.isDemo && r.publish && !r.mine.length).map((r) => r.website);

  return (
    <>
      <PageHeader
        title={t(statusOnly ? "nav.connectionStatus" : "nav.accounts")}
        description={t("accounts.intro")}
        actions={edit && shared.length > 1 && (
          <Button aria-expanded={sharing} onClick={() => setSharing(!sharing)}><Users className="size-4" aria-hidden />{t("accounts.sharedTitle")}</Button>
        )}
      />
      {!accounts.data || !websites ? <Card><Skeleton /></Card> : (
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div aria-hidden className="flex h-2 gap-0.5">
              {tiles.filter((g) => g.count).map(({ key, bar, count }) => <span key={key} className={bar} style={{ flexGrow: count }} />)}
            </div>
            <div className={clsx("grid grid-cols-2", statusOnly ? "sm:grid-cols-3" : "sm:grid-cols-4")}>
              {[{ key: null, icon: Layers, tone: "bg-blue-50 text-primary", count: rows.length }, ...tiles].map(({ key, icon: Icon, tone, count }) => (
                <button key={key ?? "all"} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}
                  className={clsx("flex items-center gap-3 px-4 py-3 text-left", filter === key ? "bg-blue-50/70" : "hover:bg-slate-50")}>
                  <span className={clsx("flex size-9 shrink-0 items-center justify-center rounded-lg", tone)}><Icon className="size-5" aria-hidden /></span>
                  <span>
                    <span className="block text-xl leading-tight font-semibold tabular-nums">{count}</span>
                    <span className="block text-xs text-muted">{t(`accounts.filter_${key ?? "all"}`)}</span>
                  </span>
                </button>
              ))}
            </div>
          </Card>

          {/* Stays mounted: closing the panel must not lose a sign-in round that is running. */}
          {edit && shared.length > 1 && <div hidden={!sharing}><SharedLogin websites={shared} /></div>}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted" aria-hidden />
              <Input type="search" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("accounts.searchSite")} aria-label={t("accounts.searchSite")} />
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted"><ShieldCheck className="size-4 text-green-700" aria-hidden />{t("accounts.hint")}</p>
          </div>

          {!groups.length && <Card><Empty title={t(statusOnly && !accounts.data.items.length ? "accounts.none" : "accounts.noMatch")} /></Card>}
          {groups.map(({ key, icon: Icon, tone, rows: sites }) => (
            <Card key={key} className="overflow-hidden">
              <header className="flex items-center gap-3 px-4 py-3">
                <span className={clsx("flex size-9 shrink-0 items-center justify-center rounded-lg", tone)}><Icon className="size-5" aria-hidden /></span>
                <div>
                  <h2 className="font-semibold">{t(`accounts.filter_${key}`)} <span className="font-normal text-muted tabular-nums">{sites.length}</span></h2>
                  <p className="text-xs text-muted">{t(`accounts.group_${key}`)}</p>
                </div>
              </header>
              <ul className={clsx("border-t border-line", key === "none" && "grid grid-flow-dense sm:grid-cols-2 xl:grid-cols-3")}>
                {sites.map(({ website, mine, state, publish }) => {
                  const editing = edit && open === website.key && state !== "connected";
                  const connect = edit && state !== "connected" && (
                    <Button size="sm" variant={state === "problem" ? "primary" : "secondary"} aria-expanded={editing} aria-label={`${t(state === "problem" ? "accounts.fix" : "accounts.connect")} ${siteName(website)}`} onClick={() => setOpen(editing ? "" : website.key)}>
                      <KeyRound className="size-3.5" aria-hidden />{t(state === "problem" ? "accounts.fix" : "accounts.connect")}
                    </Button>
                  );
                  return (
                    <li key={website.key} className={clsx("-mt-px border-t border-line", editing && "col-span-full")}>
                      {!mine.length ? (
                        <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5"><SiteTitle website={website} state={state} />{connect}</div>
                      ) : (
                        <div className="grid items-center gap-x-6 gap-y-2 px-4 py-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                          <div className="flex items-center justify-between gap-3">
                            <SiteTitle website={website} state={state} />
                            {connect}
                            {site === website.key && can.edit && state === "connected" && publish && (
                              <LinkButton size="sm" variant="primary" href={`/publishing/new?site=${encodeURIComponent(website.key)}`}>
                                {t(website.isTrial ? "websites.try" : "nav.newCampaign")}
                              </LinkButton>
                            )}
                          </div>
                          <div className="space-y-2 pl-12 lg:pl-0">
                            {mine.map((a) => <AccountLine key={a.id} account={a} website={website} manage={can.manage} />)}
                          </div>
                        </div>
                      )}
                      {editing && <ConnectForm website={website} stale={mine} onDone={() => setOpen("")} />}
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
