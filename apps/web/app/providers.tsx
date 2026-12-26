"use client";

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { ToastProvider, toastError } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { I18nProvider, type Lang } from "@/lib/i18n";

export function Providers({ lang, children }: { lang: Lang; children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 10_000,
            retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
          },
        },
        mutationCache: new MutationCache({
          onError: (error, _v, _c, mutation) => {
            if (!mutation.meta?.silent) toastError(error);
          },
        }),
      }),
  );
  // Focus frames show only while moving with Tab; any click hides them again.
  useEffect(() => {
    const root = document.documentElement;
    const key = (event: KeyboardEvent) => event.key === "Tab" && root.setAttribute("data-keyboard", "");
    const pointer = () => root.removeAttribute("data-keyboard");
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", pointer, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", pointer, true);
    };
  }, []);
  return (
    <I18nProvider initial={lang}>
      <QueryClientProvider client={client}>
        <ToastProvider>{children}</ToastProvider>
      </QueryClientProvider>
    </I18nProvider>
  );
}
