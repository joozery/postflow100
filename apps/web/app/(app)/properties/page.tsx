import { PropertiesPage } from "@/features/properties/properties-page";

export default async function Page({ searchParams }: PageProps<"/properties">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";
  // The key resets the table when the global search changes.
  return <PropertiesPage key={query} query={query} />;
}
