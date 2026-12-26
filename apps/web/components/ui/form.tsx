import clsx from "clsx";
import { useId, type ComponentProps, type ReactElement, cloneElement } from "react";

const control =
  "rounded-md border border-line bg-surface px-2.5 text-sm placeholder:text-muted disabled:bg-slate-50 aria-invalid:border-error";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={clsx(control, "h-9 w-full", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={clsx(control, "w-full py-2", className)} {...props} />;
}

type Control = ReactElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }>;

export function Field({
  label, error, required, className, children,
}: { label: string; error?: string; required?: boolean; className?: string; children: Control }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-700">
        {label}
        {required && <span className="text-error" aria-hidden> *</span>}
      </label>
      {cloneElement(children, { id, "aria-invalid": !!error, "aria-describedby": error ? `${id}-error` : undefined })}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-error">{error}</p>
      )}
    </div>
  );
}
