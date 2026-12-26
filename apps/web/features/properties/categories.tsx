"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Loader } from "@/components/ui/data";
import { Input } from "@/components/ui/form";
import { Card, Empty, PageHeader } from "@/components/ui/misc";
import { useAction } from "@/hooks/use-action";
import { useCan } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { formValues } from "@/lib/form-values";
import { useI18n } from "@/lib/i18n";

export function Categories() {
  const { t } = useI18n();
  const can = useCan();
  const add = useAction((name: string) => api("/categories", { method: "POST", body: { name } }));
  const remove = useAction((id: string) => api(`/categories/${id}`, { method: "DELETE" }));
  return (
    <>
      <PageHeader title={t("nav.categories")} />
      <Card>
        {can.manage && (
          <form className="flex max-w-md gap-2 border-b border-line p-3" onSubmit={(e) => { const form = e.currentTarget; add.mutate(formValues(e).name!, { onSuccess: () => form.reset() }); }}>
            <Input name="name" required maxLength={80} aria-label={t("categories.name")} placeholder={t("categories.name")} />
            <Button type="submit" variant="primary">{t("common.add")}</Button>
          </form>
        )}
        <Loader<{ items: { id: string; name: string }[] }> path="/categories">
          {(data) => !data.items.length ? <Empty /> : (
            <ul>
              {data.items.map((c) => (
                <li key={c.id} className="flex items-center justify-between border-b border-line px-4 py-2 last:border-0">
                  {c.name}
                  {can.manage && (
                    <Confirm title={t("categories.deleteTitle", { name: c.name })} onConfirm={() => remove.mutate(c.id)}>
                      <Button size="sm" variant="ghost" aria-label={t("common.delete")}><Trash2 className="size-3.5 text-error" /></Button>
                    </Confirm>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Loader>
      </Card>
    </>
  );
}
