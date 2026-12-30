import { NewShortlist } from "@/features/shortlists/editor";

export default async function Page({ searchParams }: PageProps<"/shortlists/new">) {
  const { property } = await searchParams;
  const ids = typeof property === "string" && property ? property.split(",") : [];
  return <NewShortlist key={ids.join()} propertyIds={[...new Set(ids)]} />;
}
