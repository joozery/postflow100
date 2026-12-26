"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Card, Checkbox } from "@/components/ui/misc";
import { toast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Website } from "@/types";

/** One username and password for many websites. Each still gets its own encrypted account. */
export function SharedLogin({ websites }: { websites: Website[] }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const [skipped, setSkipped] = useState<string[]>([]);
  const [progress, setProgress] = useState("");
  const chosen = websites.filter((w) => !skipped.includes(w.key));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const credentials = { username: String(data.get("username")), password: String(data.get("password")) };
    let ok = 0;
    // One at a time: every check signs in on the real website with a real browser.
    for (const [index, website] of chosen.entries()) {
      setProgress(t("accounts.sharedProgress", { current: index + 1, total: chosen.length, name: website.name }));
      try {
        const account = await api<{ status: string }>("/accounts", {
          method: "POST",
          body: { websiteKey: website.key, label: website.name, credentials, settings: {} },
        });
        if (account.status === "connected") ok += 1;
      } catch {
        // The result line below counts it as not connected.
      }
    }
    setProgress("");
    form.reset();
    toast(t("accounts.sharedDone", { ok, total: chosen.length }));
    await client.invalidateQueries();
  };

  return (
    <Card title={t("accounts.sharedTitle")}>
      <form onSubmit={(e) => void submit(e)} autoComplete="off" className="space-y-3 p-4">
        <p className="text-sm text-muted">{t("accounts.sharedHint")}</p>
        {!websites.length ? <p className="text-sm">{t("accounts.sharedNone")}</p> : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("accounts.sharedUsername")} required><Input name="username" required maxLength={200} autoComplete="off" /></Field>
              <Field label={t("accounts.sharedPassword")} required><Input name="password" type="password" required maxLength={200} autoComplete="new-password" /></Field>
            </div>
            <ul className="flex flex-wrap gap-4">
              {websites.map((w) => (
                <li key={w.key} className="flex items-center gap-2 text-sm">
                  <Checkbox label={w.name} checked={!skipped.includes(w.key)} onChange={(on) => setSkipped((l) => (on ? l.filter((k) => k !== w.key) : [...l, w.key]))} />
                  <span>{w.name}</span>
                </li>
              ))}
            </ul>
            <Button type="submit" variant="primary" disabled={!chosen.length} loading={!!progress}>{t("accounts.sharedConnect", { total: chosen.length })}</Button>
            {progress && <p className="text-sm text-muted" role="status">{progress}</p>}
          </>
        )}
      </form>
    </Card>
  );
}
