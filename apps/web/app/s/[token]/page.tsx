import type { Metadata } from "next";
import { isMember, loadList } from "@/features/shortlists/shared-data";
import { SharedList } from "@/features/shortlists/shared-list";

export async function generateMetadata({ params }: PageProps<"/s/[token]">): Promise<Metadata> {
  const data = await loadList((await params).token);
  const cover = data.properties.find((p) => p.coverUrl)?.coverUrl;
  const description = data.message || data.properties.slice(0, 3).map((p) => p.title).filter(Boolean).join(" · ");
  return {
    title: data.title, description, robots: { index: false, follow: false },
    openGraph: { title: data.title, description, siteName: data.organization.name, images: cover ? [cover] : [] },
  };
}

export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params;
  return <SharedList token={token} data={await loadList(token)} counted={!(await isMember())} />;
}
