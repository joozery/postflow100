"use client";

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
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
  return (
    <I18nProvider initial={lang}>
      <QueryClientProvider client={client}>
        <ToastProvider>{children}</ToastProvider>
      </QueryClientProvider>
    </I18nProvider>
  );
}
