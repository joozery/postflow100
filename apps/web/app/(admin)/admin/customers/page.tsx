import { Customers } from "@/features/admin/customers";
import { STATES } from "@/features/admin/types";

export default async function Page({ searchParams }: PageProps<"/admin/customers">) {
  const { state } = await searchParams;
  return <Customers initial={STATES.find((s) => s === state) ?? ""} />;
}
