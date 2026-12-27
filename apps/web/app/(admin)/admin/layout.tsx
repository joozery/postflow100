import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { auth } from "@/auth";
import { AdminShell } from "@/features/admin/shell";

export const metadata: Metadata = { title: "100Web Admin" };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  if (!(await auth())) redirect("/login");
  return <AdminShell>{children}</AdminShell>;
}
