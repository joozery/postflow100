"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Empty, PageHeader } from "@/components/ui/misc";
import { toastError } from "@/components/ui/toast";
import { useCan } from "@/hooks/use-api";
import { api, download } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

export function ImportExport() {
  const { t } = useI18n();
  const can = useCan();
  const client = useQueryClient();
  const upload = useMutation({
    mutationFn: (file: File) => {
      const body = new FormData();
      body.append("file", file);
      return api<{ created: number; renamed: { row: number; from: string; to: string }[]; errors: { row: number; message: string }[] }>("/properties/import", { method: "POST", body });
    },
    onSettled: () => client.invalidateQueries(),
  });
  if (!can.edit) return <Empty title={t("error.FORBIDDEN")} />;
  return (
    <>
      <PageHeader title={t("nav.import")} description={t("import.hint")} />
      <Card>
        <div className="flex flex-wrap items-center gap-2 p-4">
          <Button onClick={() => download("/properties/import-template", "post100-import-template.xlsx").catch(toastError)}><Download className="size-4" />{t("import.template")}</Button>
          <Button onClick={() => download("/properties/export", "properties.xlsx").catch(toastError)}><Download className="size-4" />{t("import.export")}</Button>
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 font-medium text-white in-data-keyboard:focus-within:outline-2">
            <Upload className="size-4" />{t(upload.isPending ? "common.uploading" : "import.upload")}
            <input type="file" accept=".xlsx" className="sr-only" disabled={upload.isPending} onChange={(e) => { const file = e.target.files?.[0]; if (file) upload.mutate(file); e.target.value = ""; }} />
          </label>
        </div>
        {upload.data && (
          <div role="status" className="border-t border-line p-4">
            <p className="font-medium">{t("import.result", { created: upload.data.created, errors: upload.data.errors.length })}</p>
            {upload.data.renamed.length > 0 && (
              <ul className="mt-2 text-xs text-muted">{upload.data.renamed.map((r) => <li key={r.row}>{t("import.row", { row: r.row })}: {t("property.codeChanged", { from: r.from, to: r.to })}</li>)}</ul>
            )}
            <ul className="mt-2 text-xs text-error">{upload.data.errors.map((e) => <li key={`${e.row}-${e.message}`}>{t("import.row", { row: e.row })}: {e.message}</li>)}</ul>
          </div>
        )}
      </Card>
    </>
  );
}
