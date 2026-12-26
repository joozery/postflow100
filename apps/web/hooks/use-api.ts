"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Account, Me, Member, Website } from "@/types";

export function useGet<T>(path: string, options: { refetch?: number; enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [path],
    queryFn: () => api<T>(path),
    refetchInterval: options.refetch,
    enabled: options.enabled,
    placeholderData: keepPreviousData,
  });
}

export const useMe = () => useGet<Me>("/auth/me");
export const useAccounts = () => useGet<{ items: Account[] }>("/accounts");
export const useWebsites = () => useGet<{ items: Website[] }>("/websites");
export const useTeam = () => useGet<{ items: Member[] }>("/team");

/** UI affordance only; the API enforces the same rule. */
export function useCan() {
  const role = useMe().data?.role;
  return { edit: role === "owner" || role === "agent", manage: role === "owner" };
}
