import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { auth } from "@/auth";
import { Shell } from "@/components/layout/shell";

export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!(await auth())) redirect("/login");
  return <Shell>{children}</Shell>;
}
