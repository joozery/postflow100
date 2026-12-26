"use client";

import { BankLogo } from "@/components/ui/bank-logo";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Grid, Loader } from "@/components/ui/data";
import { Field, Input } from "@/components/ui/form";
import { Card, table } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { BANKS } from "@/lib/banks";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Payment, PaymentInfo } from "@/types";

type Data = { items: (Payment & { organizationName: string; slipUrl: string })[]; paymentInfo: Partial<PaymentInfo> };

const FIELDS = [
  ["accountName", "billing.accountName"], ["promptpayId", "billing.promptpay"],
  ["accountNumber", "billing.accountNumber"],
] as const;

function BankField({ value }: { value: string }) {
  const { t, lang } = useI18n();
  return (
    <Field label={t("billing.bank")}>
      <Select
        name="bankCode"
        defaultValue={value}
        options={[{ value: "", label: "—" }, ...BANKS.map((b) => ({ value: b.code, label: b[lang], icon: <BankLogo code={b.code} className="size-5 rounded" /> }))]}
      />
    </Field>
  );
}

export function AdminPayments() {
  const { t, lang } = useI18n();
  const review = useAction((v: { id: string; action: "approve" | "reject" }) => api(`/admin/payments/${v.id}/${v.action}`, { method: "POST" }));
  const save = useAction((body: Record<string, FormDataEntryValue>) => api("/admin/payment-info", { method: "PUT", body }));

  return (
    <Loader<Data> path="/admin/payments">
      {(data) => (
        <>
          <Card title={t("billing.pending")}>
            <Grid head={["auth.organization", "billing.date", "billing.amount", "billing.slip", "common.actions"]}>
              {data.items.map((p) => (
                <tr key={p.id}>
                  <td className={table.td}>{p.organizationName}</td>
                  <td className={table.td}>{formatDate(p.createdAt, lang)}</td>
                  <td className={table.td}>฿{formatNumber(p.amountThb, lang)}<p className="text-xs text-muted">{t((p.months ?? 1) ? "billing.months" : "billing.trial", { months: p.months ?? 1 })}</p></td>
                  <td className={table.td}><a href={p.slipUrl} target="_blank" rel="noreferrer" className="text-primary underline">{t("billing.viewSlip")}</a>{p.slipCheck && p.slipCheck !== "not_configured" && <p className="text-xs text-warning">{t("billing.checkResult", { code: p.slipCheck })}</p>}</td>
                  <td className={table.td}>
                    <span className="flex gap-2">
                      {(["approve", "reject"] as const).map((action) => (
                        <Confirm key={action} title={`${t(`billing.${action}`)}: ${p.organizationName}`} onConfirm={() => review.mutate({ id: p.id, action })}>
                          <Button size="sm" variant={action === "approve" ? "primary" : "danger"}>{t(`billing.${action}`)}</Button>
                        </Confirm>
                      ))}
                    </span>
                  </td>
                </tr>
              ))}
            </Grid>
            {!data.items.length && <p className="p-4 text-center text-muted">{t("common.empty")}</p>}
          </Card>

          <Card title={t("billing.receiving")}>
            <form className="grid gap-3 p-4 sm:grid-cols-2" onSubmit={(e) => {
              e.preventDefault();
              save.mutate(Object.fromEntries(new FormData(e.currentTarget)));
            }}>
              <BankField value={data.paymentInfo.bankCode ?? ""} />
              {FIELDS.map(([name, label]) => (
                <Field key={name} label={t(label)}>
                  <Input name={name} required={name === "accountName"} defaultValue={data.paymentInfo[name] ?? ""} />
                </Field>
              ))}
              <div className="sm:col-span-2"><Button type="submit" variant="primary" loading={save.isPending}>{t("common.save")}</Button></div>
            </form>
          </Card>
        </>
      )}
    </Loader>
  );
}
