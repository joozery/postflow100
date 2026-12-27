import { Jobs } from "@/features/admin/jobs";
import { JOB_GROUPS } from "@/features/admin/types";

export default async function Page({ searchParams }: PageProps<"/admin/jobs">) {
  const { group, website, customer } = await searchParams;
  return <Jobs group={JOB_GROUPS.find((g) => g === group) ?? ""} website={typeof website === "string" ? website : ""} customer={typeof customer === "string" ? customer : ""} />;
}
