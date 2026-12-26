"use client";

import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Grid } from "@/components/ui/data";
import { Field, Input } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { Card, PageHeader, Skeleton, table } from "@/components/ui/misc";
import { useAction } from "@/hooks/use-action";
import { useCan, useMe, useTeam } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formValues } from "@/lib/form-values";
import { useI18n } from "@/lib/i18n";

export function Team() {
  const { t } = useI18n();
  const can = useCan();
  const me = useMe().data;
  const team = useTeam().data?.items;
  const add = useAction((body: Record<string, string>) => api("/team", { method: "POST", body }));
  const role = useAction((v: { id: string; role: string }) => api(`/team/${v.id}`, { method: "PATCH", body: { role: v.role } }));
  const remove = useAction((id: string) => api(`/team/${id}`, { method: "DELETE" }));
  const roles = ["owner", "agent", "viewer"].map((r) => ({ value: r, label: t(`role.${r}`) }));
  return (
    <div className="space-y-4">
      <PageHeader title={t("nav.team")} description={t("team.hint")} />
      {can.manage && (
        <Card title={t("team.add")}>
          <form className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5" autoComplete="off" onSubmit={(e) => { const form = e.currentTarget; add.mutate(formValues(e), { onSuccess: () => form.reset() }); }}>
            <Field label={t("auth.name")}><Input name="name" required /></Field>
            <Field label={t("auth.email")}><Input name="email" type="email" required /></Field>
            <Field label={t("team.tempPassword")}><Input name="password" type="password" minLength={8} required autoComplete="new-password" /></Field>
            <Field label={t("team.role")}><Select name="role" defaultValue="agent" options={roles} /></Field>
            <Button type="submit" variant="primary" className="self-end" loading={add.isPending}>{t("common.add")}</Button>
          </form>
        </Card>
      )}
      <Card>
        {!team ? <Skeleton /> : (
          <Grid head={["auth.name", "auth.email", "team.role", "common.actions"]}>
            {team.map((m) => {
              const editable = can.manage && m.userId !== me?.id;
              return (
                <tr key={m.id}>
                  <td className={table.td}>{m.name}</td>
                  <td className={`${table.td} text-muted`}>{m.email || "—"}</td>
                  <td className={table.td}>
                    {editable ? <Select aria-label={t("team.role")} className="w-auto" value={m.role} options={roles} onChange={(next) => role.mutate({ id: m.id, role: next })} /> : t(`role.${m.role}`)}
                  </td>
                  <td className={table.td}>
                    {editable && (
                      <Confirm title={t("team.removeTitle", { name: m.name })} onConfirm={() => remove.mutate(m.id)}>
                        <Button size="sm" variant="danger">{t("common.delete")}</Button>
                      </Confirm>
                    )}
                  </td>
                </tr>
              );
            })}
          </Grid>
        )}
      </Card>
    </div>
  );
}
