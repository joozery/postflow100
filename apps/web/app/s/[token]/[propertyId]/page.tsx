import type { Metadata } from "next";
import { isMember, loadDetail } from "@/features/shortlists/shared-data";
import { SharedDetail } from "@/features/shortlists/shared-detail";

export async function generateMetadata({ params }: PageProps<"/s/[token]/[propertyId]">): Promise<Metadata> {
  const { token, propertyId } = await params;
  const { property, organization } = await loadDetail(token, propertyId);
  const title = property.title || property.code || "";
  const description = property.description?.slice(0, 160);
  return {
    title, description, robots: { index: false, follow: false },
    openGraph: { title, description, siteName: organization.name, images: property.images.slice(0, 1) },
  };
}

export default async function Page({ params }: PageProps<"/s/[token]/[propertyId]">) {
  const { token, propertyId } = await params;
  return <SharedDetail token={token} data={await loadDetail(token, propertyId)} counted={!(await isMember())} />;
}
