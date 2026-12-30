import type { Metadata } from "next";
import { Kanit } from "next/font/google";
import { Home } from "@/features/home/home";
import { getPackages } from "@/features/home/packages";

/** Heavy and geometric like the logo; only the home page uses it, for headings. */
const display = Kanit({ subsets: ["latin", "thai"], weight: ["500", "600"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "100Web – กรอกครั้งเดียว ลงประกาศอสังหาฯ ได้หลายเว็บ",
  description: "ระบบลงประกาศอสังหาริมทรัพย์หลายเว็บไซต์ พร้อมลิงก์ตรวจสอบและรายงาน PDF",
};

export default async function Page() {
  return <div className={display.variable}><Home packages={await getPackages()} /></div>;
}
