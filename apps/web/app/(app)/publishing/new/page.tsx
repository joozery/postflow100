import { Wizard } from "@/features/publishing/wizard";

export default async function Page({ searchParams }: PageProps<"/publishing/new">) {
  const { property, site } = await searchParams;
  return <Wizard initialSite={typeof site === "string" ? site : ""} initialProperties={typeof property === "string" && property ? property.split(",") : []} />;
}
