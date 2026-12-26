import { Wizard } from "@/features/publishing/wizard";

export default async function Page({ searchParams }: PageProps<"/publishing/new">) {
  const { property } = await searchParams;
  return <Wizard initialProperties={typeof property === "string" && property ? property.split(",") : []} />;
}
