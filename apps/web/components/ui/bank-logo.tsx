import clsx from "clsx";
import { findBank } from "@/lib/banks";

export function BankLogo({ code, className }: { code: string; className?: string }) {
  const bank = findBank(code);
  if (!bank) return null;
  return (
    <span className={clsx("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg", className)} style={{ backgroundColor: bank.color }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- small local SVG */}
      <img src={`/banks/${bank.code}.svg`} alt="" className="size-full" />
    </span>
  );
}
