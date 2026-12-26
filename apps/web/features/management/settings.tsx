"use client";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { Card, PageHeader } from "@/components/ui/misc";
import { useAction } from "@/hooks/use-action";
import { useCan, useMe } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formValues } from "@/lib/form-values";
import { useI18n } from "@/lib/i18n";

export function Settings() {
  const { t, lang, setLang } = useI18n();
  const can = useCan();
  const me = useMe().data;
  const rename = useAction((body: Record<string, string>) => api("/organization", { method: "PATCH", body }));
  const password = useAction((body: Record<string, string>) => api("/auth/password", { method: "POST", body }));
  return (
    <div className="max-w-xl space-y-4">
      <PageHeader title={t("nav.settings")} />
      {can.manage && me && (
        <Card title={t("auth.organization")}>
          <form className="flex items-end gap-2 p-4" onSubmit={(e) => rename.mutate(formValues(e))}>
            <Field label={t("auth.organization")} className="flex-1"><Input name="name" required maxLength={120} defaultValue={me.organization.name} /></Field>
            <Button type="submit" variant="primary">{t("common.save")}</Button>
          </form>
        </Card>
      )}
      <Card title={t("shell.language")}>
        <div className="p-4">
          <Select
            aria-label={t("shell.language")}
            value={lang}
            onChange={(next) => setLang(next === "en" ? "en" : "th")}
            options={[{ value: "th", label: "ไทย" }, { value: "en", label: "English" }]}
          />
        </div>
      </Card>
      <Card title={t("settings.password")}>
        <form className="space-y-3 p-4" onSubmit={(e) => { const form = e.currentTarget; password.mutate(formValues(e), { onSuccess: () => form.reset() }); }}>
          <Field label={t("settings.currentPassword")}><Input name="currentPassword" type="password" required autoComplete="current-password" /></Field>
          <Field label={t("settings.newPassword")}><Input name="newPassword" type="password" required minLength={8} autoComplete="new-password" /></Field>
          <Button type="submit" variant="primary">{t("common.save")}</Button>
        </form>
      </Card>
    </div>
  );
}
