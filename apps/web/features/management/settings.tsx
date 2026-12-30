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
  const logo = useAction(async (file: File) => {
    if (file.size > 5 * 1024 * 1024) throw new Error(t("settings.logoTooLarge"));
    const target = await api<{ key: string; url: string; headers: Record<string, string> }>("/organization/logo/presign", {
      method: "POST", body: { filename: file.name, contentType: file.type, size: file.size },
    });
    const uploaded = await fetch(target.url, { method: "PUT", headers: target.headers, body: file });
    if (!uploaded.ok) throw new Error(t("error.UPLOAD_FAILED"));
    return api("/organization/logo/complete", { method: "POST", body: { key: target.key } });
  });
  const removeLogo = useAction(() => api("/organization/logo", { method: "DELETE" }));
  const password = useAction((body: Record<string, string>) => api("/auth/password", { method: "POST", body }));
  return (
    <div className="max-w-xl space-y-4">
      <PageHeader title={t("nav.settings")} />
      {can.manage && me && (
        <Card title={t("auth.organization")}>
          <div className="space-y-4 p-4">
            <form className="flex items-end gap-2" onSubmit={(e) => rename.mutate(formValues(e))}>
              <Field label={t("auth.organization")} className="flex-1"><Input name="name" required maxLength={120} defaultValue={me.organization.name} /></Field>
              <Button type="submit" variant="primary">{t("common.save")}</Button>
            </form>
            <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
              {me.organization.logoUrl && <img src={me.organization.logoUrl} alt={t("settings.clientLogo")} className="h-14 max-w-40 rounded border border-line bg-white object-contain p-1" />}
              <Field label={t("settings.clientLogo")} className="min-w-52 flex-1">
                <Input type="file" accept="image/png,image/jpeg,image/webp" disabled={logo.isPending} onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  if (file) logo.mutate(file);
                  e.currentTarget.value = "";
                }} />
              </Field>
              <p className="w-full text-xs text-muted">{t("settings.logoHint")}</p>
              {me.organization.logoUrl && <Button disabled={removeLogo.isPending} onClick={() => removeLogo.mutate()}>{t("common.delete")}</Button>}
            </div>
          </div>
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
