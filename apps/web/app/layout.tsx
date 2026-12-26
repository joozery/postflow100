import type { Metadata } from "next";
import { Inter, Noto_Sans_Thai } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "./providers";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const thai = Noto_Sans_Thai({ subsets: ["thai"], variable: "--font-thai" });

export const metadata: Metadata = { title: "POST100", description: "ระบบจัดการและเผยแพร่ประกาศอสังหาริมทรัพย์" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lang = (await cookies()).get("lang")?.value === "en" ? "en" : "th";
  return (
    <html lang={lang} className={`${inter.variable} ${thai.variable}`}>
      <body className="font-sans antialiased">
        <Providers lang={lang}>{children}</Providers>
      </body>
    </html>
  );
}
