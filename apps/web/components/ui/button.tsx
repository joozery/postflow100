import clsx from "clsx";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";

const variants = {
  primary: "bg-primary text-white hover:bg-primary-hover border-transparent",
  secondary: "bg-surface border-line hover:bg-slate-50",
  danger: "bg-surface border-line text-error hover:bg-red-50",
  ghost: "border-transparent hover:bg-slate-100",
};
const sizes = { sm: "h-7 px-2 text-xs", md: "h-9 px-3" };

type Style = { variant?: keyof typeof variants; size?: keyof typeof sizes };

export const buttonClass = ({ variant = "secondary", size = "md" }: Style = {}) =>
  clsx(
    "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border font-medium whitespace-nowrap disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
  );

export function Button({
  variant, size, loading, className, children, disabled, type = "button", ...props
}: ComponentProps<"button"> & Style & { loading?: boolean }) {
  return (
    <button type={type} className={clsx(buttonClass({ variant, size }), className)} disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function LinkButton({ variant, size, className, ...props }: ComponentProps<typeof Link> & Style) {
  return <Link className={clsx(buttonClass({ variant, size }), className)} {...props} />;
}
