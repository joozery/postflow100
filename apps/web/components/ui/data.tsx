"use client";

import type { ReactNode } from "react";
import { ErrorState, Skeleton, table } from "@/components/ui/misc";
import { useGet } from "@/hooks/use-api";
import { useI18n } from "@/lib/i18n";

export function Grid({ head, children }: { head: string[]; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className={table.wrap}>
      <table className={table.table}>
        <thead><tr>{head.map((k) => <th key={k} className={table.th}>{t(k)}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Loader<T>({ path, children }: { path: string; children: (data: T) => ReactNode }) {
  const result = useGet<T>(path, { refetch: 15_000 });
  if (result.isError) return <ErrorState error={result.error} retry={() => void result.refetch()} />;
  return result.data ? <>{children(result.data)}</> : <Skeleton />;
}
