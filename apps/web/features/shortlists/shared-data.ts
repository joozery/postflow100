import "server-only";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { SharedDetail, SharedList } from "@/types";

const API = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8100";

async function load<T>(path: string): Promise<T> {
  const response = await fetch(`${API}/api/v1/public/shortlists/${path}`, { cache: "no-store" });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`Shared page: HTTP ${response.status}`);
  return (await response.json()) as T;
}

// `cache`: the metadata and the page ask for the same thing.
export const loadList = cache((token: string) => load<SharedList>(encodeURIComponent(token)));
export const loadDetail = cache((token: string, id: string) =>
  load<SharedDetail>(`${encodeURIComponent(token)}/properties/${encodeURIComponent(id)}`));

/** People signed in to 100Web are looking at their own work, so they are not counted. */
export async function isMember(): Promise<boolean> {
  return (await cookies()).getAll().some((c) => /^(__Secure-)?authjs\.session-token(\.\d+)?$/.test(c.name));
}
