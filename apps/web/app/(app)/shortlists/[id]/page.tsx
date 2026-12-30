import { EditShortlist } from "@/features/shortlists/editor";

export default async function Page({ params }: PageProps<"/shortlists/[id]">) {
  return <EditShortlist id={(await params).id} />;
}
