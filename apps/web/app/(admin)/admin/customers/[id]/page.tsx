import { Customer } from "@/features/admin/customer";

export default async function Page({ params }: PageProps<"/admin/customers/[id]">) {
  return <Customer id={(await params).id} />;
}
