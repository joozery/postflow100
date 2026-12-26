"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Unplug } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Field, Input } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { Card, DemoBadge, Empty, PageHeader, Skeleton, StatusBadge, table } from "@/components/ui/misc";
import { toast } from "@/components/ui/toast";
import { useAccounts, useCan, useWebsites } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { SharedLogin } from "./shared-login";
import type { Account, FieldSpec, Website } from "@/types";

function ConnectForm({ website }: { website: Website }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const connect = useMutation({
    mutationFn: (body: unknown) => api("/accounts", { method: "POST", body }),
    onSuccess: () => {
      toast(t("accounts.connected"));
      void client.invalidateQueries();
    },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const pick = (specs: FieldSpec[]) => Object.fromEntries(specs.map((s) => [s.name, String(data.get(s.name) ?? "")]).filter(([, v]) => v));
    connect.mutate(
      { websiteKey: website.key, label: String(data.get("label") ?? ""), credentials: pick(website.credentialFields), settings: pick(website.settingFields) },
      { onSuccess: () => form.reset() },
    );
  };
  return (
    <form onSubmit={submit} autoComplete="off" className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
      <Field label={t("accounts.label")} required><Input name="label" required maxLength={80} defaultValue={website.name} /></Field>
      {[...website.credentialFields, ...website.settingFields].map((f) => (
        <Field key={f.name} label={f.label} required={f.required}>
          {f.kind === "select" ? (
            <Select name={f.name} options={f.options.map((o) => ({ value: o, label: o }))} />
          ) : (
            <Input name={f.name} type={f.kind} required={f.required} autoComplete={f.kind === "password" ? "new-password" : "off"} />
          )}
        </Field>
      ))}
      <div className="sm:col-span-2 lg:col-span-4">
        {website.isDemo && <p className="mb-2 text-xs text-amber-700">{t("accounts.demoWarning")}</p>}
        <Button type="submit" variant="primary" loading={connect.isPending}>{t("accounts.connect")}</Button>
      </div>
    </form>
  );
}

/** Every website has its own username and password, set here one at a time. */
function SiteConnections({ websites, accounts }: { websites: Website[]; accounts: Account[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState("");
  const [search, setSearch] = useState("");
  const rows = websites.filter((w) => w.name.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <Card title={t("accounts.perSite")}>
      <div className="space-y-2 border-b border-line p-3">
        <p className="text-sm text-muted">{t("accounts.perSiteHint")}</p>
        <Input type="search" className="max-w-xs" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("accounts.searchSite")} aria-label={t("accounts.searchSite")} />
      </div>
      <ul>
        {rows.map((w) => {
          const mine = accounts.filter((a) => a.websiteKey === w.key);
          return (
            <li key={w.key} className="border-b border-line last:border-0">
              <div className="flex flex-wrap items-center gap-3 px-4 py-2">
                <span className="min-w-48 flex-1">{w.name}</span>
                {w.isDemo && <DemoBadge />}
                <span className="text-xs text-muted">{t(w.capabilities.includes("create_listing") ? "accounts.canPublish" : "accounts.loginOnly")}</span>
                {mine.length ? <StatusBadge status={mine.some((a) => a.status === "connected") ? "connected" : mine[0].status} /> : <span className="text-xs text-muted">{t("accounts.notSet")}</span>}
                <Button size="sm" aria-expanded={open === w.key} onClick={() => setOpen(open === w.key ? "" : w.key)}>{t("accounts.setUp")}</Button>
              </div>
              {open === w.key && <ConnectForm website={w} />}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function Accounts({ statusOnly }: { statusOnly?: boolean }) {
  const { t, lang } = useI18n();
  const can = useCan();
  const client = useQueryClient();
  const accounts = useAccounts();
  const websites = useWebsites().data?.items ?? [];
  const check = useMutation({ mutationFn: (id: string) => api(`/accounts/${id}/check`, { method: "POST" }), onSettled: () => client.invalidateQueries() });
  const remove = useMutation({ mutationFn: (id: string) => api(`/accounts/${id}`, { method: "DELETE" }), onSettled: () => client.invalidateQueries() });

  return (
    <div className="space-y-4">
      <PageHeader title={t(statusOnly ? "nav.connectionStatus" : "nav.accounts")} description={t("accounts.hint")} />
      {!statusOnly && can.manage && accounts.data && websites.length > 0 && (
        <SharedLogin
          websites={websites.filter((w) => !w.isDemo && w.capabilities.includes("create_listing") && !accounts.data.items.some((a) => a.websiteKey === w.key))}
        />
      )}
      {!statusOnly && can.manage && accounts.data && websites.length > 0 && (
        <SiteConnections websites={websites} accounts={accounts.data.items} />
      )}
      <Card>
        {!accounts.data ? <Skeleton /> : !accounts.data.items.length ? <Empty title={t("accounts.none")} /> : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                <tr>{["accounts.label", "job.website", "common.status", "accounts.lastChecked", "common.actions"].map((k) => <th key={k} className={table.th}>{t(k)}</th>)}</tr>
              </thead>
              <tbody>
                {accounts.data.items.map((a) => (
                  <tr key={a.id}>
                    <td className={table.td}>{a.label}</td>
                    <td className={table.td}>{websites.find((w) => w.key === a.websiteKey)?.name ?? a.websiteKey}</td>
                    <td className={table.td}><StatusBadge status={a.status} />{a.lastError && <p className="text-xs text-error">{a.lastError}</p>}</td>
                    <td className={`${table.td} text-muted`}>{formatDate(a.lastCheckedAt, lang)}</td>
                    <td className={table.td}>
                      {can.manage && (
                        <div className="flex gap-1">
                          <Button size="sm" onClick={() => check.mutate(a.id)}><RefreshCw className="size-3.5" />{t("accounts.check")}</Button>
                          <Confirm title={t("accounts.disconnectTitle", { label: a.label })} description={t("accounts.disconnectHint")} onConfirm={() => remove.mutate(a.id)}>
                            <Button size="sm" variant="danger"><Unplug className="size-3.5" />{t("accounts.disconnect")}</Button>
                          </Confirm>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
