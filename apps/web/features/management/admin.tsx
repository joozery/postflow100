"use client";

import { Grid, Loader } from "@/components/ui/data";
import { Select } from "@/components/ui/select";
import { Card, PageHeader, StatusBadge, table } from "@/components/ui/misc";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { AdminPayments } from "./admin-payments";

export function Admin() {
  const { t } = useI18n();
  const plan = useAction((v: { id: string; planCode: string }) => api(`/admin/organizations/${v.id}/plan`, { method: "PATCH", body: { planCode: v.planCode } }));
  type Data = {
    organizations: { id: string; name: string; planCode: string }[];
    plans: string[];
    users: number;
    jobs: Record<string, number>;
    health: { mongodb: boolean; redis: boolean; workers: string[] };
  };
  return (
    <>
      <PageHeader title={t("nav.admin")} />
      <Loader<Data> path="/admin/overview">
        {(data) => (
          <div className="space-y-4">
            <AdminPayments />
            <Card title={t("admin.health")}>
              <dl className="grid gap-3 p-4 sm:grid-cols-4">
                <div><dt className="text-muted">MongoDB</dt><dd><StatusBadge status={data.health.mongodb ? "connected" : "error"} /></dd></div>
                <div><dt className="text-muted">Redis</dt><dd><StatusBadge status={data.health.redis ? "connected" : "error"} /></dd></div>
                <div><dt className="text-muted">Workers</dt><dd>{data.health.workers.join(", ") || <StatusBadge status="error" />}</dd></div>
                <div><dt className="text-muted">{t("admin.users")}</dt><dd>{data.users}</dd></div>
              </dl>
              <p className="border-t border-line px-4 py-2 text-xs text-muted">{Object.entries(data.jobs).map(([k, v]) => `${t(`status.${k}`)}: ${v}`).join(" · ")}</p>
            </Card>
            <Card title={t("admin.organizations")}>
              <Grid head={["auth.organization", "nav.subscription"]}>
                {data.organizations.map((o) => (
                  <tr key={o.id}>
                    <td className={table.td}>{o.name}</td>
                    <td className={table.td}>
                      <Select aria-label={o.name} className="w-auto" value={o.planCode} options={data.plans.map((p) => ({ value: p, label: p }))} onChange={(planCode) => plan.mutate({ id: o.id, planCode })} />
                    </td>
                  </tr>
                ))}
              </Grid>
            </Card>
          </div>
        )}
      </Loader>
    </>
  );
}
