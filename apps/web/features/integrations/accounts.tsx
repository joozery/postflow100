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
import type { FieldSpec, Website } from "@/types";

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
      <Field label={t("accounts.label")} required><Input name="label" required maxLength={80} /></Field>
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

export function Accounts({ statusOnly }: { statusOnly?: boolean }) {
  const { t, lang } = useI18n();
  const can = useCan();
  const client = useQueryClient();
  const accounts = useAccounts();
  const websites = useWebsites().data?.items ?? [];
  const [websiteKey, setWebsiteKey] = useState("");
  const website = websites.find((w) => w.key === websiteKey) ?? websites[0];
  const check = useMutation({ mutationFn: (id: string) => api(`/accounts/${id}/check`, { method: "POST" }), onSettled: () => client.invalidateQueries() });
  const remove = useMutation({ mutationFn: (id: string) => api(`/accounts/${id}`, { method: "DELETE" }), onSettled: () => client.invalidateQueries() });

  return (
    <div className="space-y-4">
      <PageHeader title={t(statusOnly ? "nav.connectionStatus" : "nav.accounts")} description={t("accounts.hint")} />
      {!statusOnly && can.manage && accounts.data && websites.length > 0 && (
        <SharedLogin
          websites={websites.filter((w) => !w.isDemo && !accounts.data.items.some((a) => a.websiteKey === w.key))}
        />
      )}
      {!statusOnly && can.manage && website && (
        <Card
          title={<span className="flex items-center gap-2">{t("accounts.add")} {website.isDemo && <DemoBadge />}</span>}
          actions={
            <Select aria-label={t("job.website")} className="w-auto" value={website.key} onChange={setWebsiteKey} options={websites.map((w) => ({ value: w.key, label: w.name }))} />
          }
        >
          <ConnectForm key={website.key} website={website} />
        </Card>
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
