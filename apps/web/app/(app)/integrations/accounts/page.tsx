import { Accounts } from "@/features/integrations/accounts";

export default async function Page({ searchParams }: PageProps<"/integrations/accounts">) {
  const { site } = await searchParams;
  return <Accounts site={typeof site === "string" ? site : ""} />;
}
