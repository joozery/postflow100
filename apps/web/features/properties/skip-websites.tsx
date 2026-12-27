"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { EyeOff } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAccounts, useWebsites } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { PropertyImage } from "@/types";

/** Choose the websites that must not receive one photo. The photo itself stays on the property. */
export function SkipWebsites({ propertyId, image }: { propertyId: string; image: PropertyImage }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const accounts = useAccounts().data?.items ?? [];
  const websites = useWebsites().data?.items ?? [];
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  // A website skipped earlier stays listed after its account is disconnected.
  const keys = [...new Set([...accounts.map((a) => a.websiteKey), ...image.skipWebsites])];
  const save = useMutation({
    mutationFn: () => api(`/properties/${propertyId}/images/${image.id}/skip`, { method: "PUT", body: { websiteKeys: chosen } }),
    onSuccess: () => setOpen(false),
    onSettled: () => client.invalidateQueries({ queryKey: [`/properties/${propertyId}`] }),
  });
  const count = image.skipWebsites.length;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (next) setChosen(image.skipWebsites); setOpen(next); }}>
      <Dialog.Trigger asChild>
        <Button size="sm" variant="ghost" aria-label={count ? t("property.skippedOn", { count }) : t("property.skipWebsites")} title={count ? t("property.skippedOn", { count }) : t("property.skipWebsites")}>
          <EyeOff className={clsx("size-3.5", count > 0 && "text-primary")} />{count > 0 && count}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-900/40" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[min(92vw,26rem)] -translate-x-1/2 -translate-y-1/2 space-y-3 overflow-y-auto rounded-lg border border-line bg-surface p-5 shadow-lg">
          <Dialog.Title className="font-semibold">{t("property.skipWebsites")}</Dialog.Title>
          <Dialog.Description className="text-muted">{t("property.skipHint")}</Dialog.Description>
          {!keys.length && <p>{t("wizard.noAccounts")}</p>}
          <ul className="space-y-1">
            {keys.map((key) => (
              <li key={key}>
                <label className="flex items-center gap-2 py-1">
                  <input
                    type="checkbox"
                    checked={chosen.includes(key)}
                    onChange={(e) => setChosen(e.target.checked ? [...chosen, key] : chosen.filter((k) => k !== key))}
                  />
                  {websites.find((w) => w.key === key)?.name ?? key}
                </label>
              </li>
            ))}
          </ul>
          <div className="flex justify-end gap-2">
            <Dialog.Close asChild><Button>{t("common.cancel")}</Button></Dialog.Close>
            <Button variant="primary" disabled={save.isPending || !keys.length} onClick={() => save.mutate()}>{t("common.save")}</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
