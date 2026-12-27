"use client";

import clsx from "clsx";
import { Toast } from "radix-ui";
import { useEffect, useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

interface Item {
  id: number;
  text?: string;
  failed?: boolean; // `text` tells about a problem
  error?: unknown;
}

let listener: ((item: Item) => void) | undefined;
let nextId = 0;

export const toast = (text: string, kind?: "error") => listener?.({ id: ++nextId, text, failed: kind === "error" });
export const toastError = (error: unknown) => listener?.({ id: ++nextId, error });

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    listener = (item) => setItems((current) => [...current.slice(-3), item]);
    return () => void (listener = undefined);
  }, []);

  const describe = (error: unknown) => {
    if (!(error instanceof ApiError)) return t("error.INTERNAL_ERROR");
    const key = `error.${error.code}`;
    const title = t(key) === key ? error.message : t(key);
    const details = error.details?.slice(0, 4).map((d) => `${d.field ?? ""}: ${d.message}`);
    return [title, ...(details ?? [])].join("\n");
  };

  return (
    <Toast.Provider duration={6000}>
      {children}
      {items.map((item) => (
        <Toast.Root
          key={item.id}
          onOpenChange={(open) => !open && setItems((c) => c.filter((i) => i.id !== item.id))}
          className={clsx("rounded-md border bg-surface px-3 py-2 shadow-md", item.text && !item.failed ? "border-line" : "border-error")}
        >
          <Toast.Description className="whitespace-pre-line">{item.text ?? describe(item.error)}</Toast.Description>
        </Toast.Root>
      ))}
      <Toast.Viewport className="fixed right-4 bottom-4 z-[60] flex w-[min(90vw,22rem)] flex-col gap-2" />
    </Toast.Provider>
  );
}
