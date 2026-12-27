import { Customers } from "@/features/admin/customers";
import { STATES } from "@/features/admin/types";

export default async function Page({ searchParams }: PageProps<"/admin/customers">) {
  const { state, q } = await searchParams;
  const search = typeof q === "string" ? q : "";
  return <Customers key={`${state}-${search}`} initial={STATES.find((s) => s === state) ?? ""} search={search} />;
}
