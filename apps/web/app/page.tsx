import type { Metadata } from "next";
import { Home } from "@/features/home/home";

export const metadata: Metadata = {
  title: "100Web – กรอกครั้งเดียว ลงประกาศอสังหาฯ ได้หลายเว็บ",
  description: "ระบบลงประกาศอสังหาริมทรัพย์หลายเว็บไซต์ พร้อมลิงก์ตรวจสอบและรายงาน PDF",
};

export default function Page() {
  return <Home />;
}
