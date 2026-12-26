"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n";

export function useAction<T>(fn: (input: T) => Promise<unknown>) {
  const { t } = useI18n();
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => toast(t("common.done")),
    onSettled: () => client.invalidateQueries(),
  });
}
