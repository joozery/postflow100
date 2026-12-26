"use client";

import clsx from "clsx";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { Select as Radix } from "radix-ui";
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface Option {
  value: string;
  label: string;
  icon?: ReactNode;
}

/** Radix items cannot have an empty value, so "" travels under this name inside the component. */
const NONE = "__none__";
const inner = (value: string) => value || NONE;

interface Props {
  options: Option[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  name?: string; // submitted with a surrounding <form>
  className?: string;
  disabled?: boolean;
  id?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

export function Select({ options, value, defaultValue, onChange, onBlur, name, className, disabled, ...aria }: Props) {
  const initial = defaultValue ?? options[0]?.value ?? "";
  const [own, setOwn] = useState(initial);
  const current = value ?? own;
  const trigger = useRef<HTMLButtonElement>(null);

  // `form.reset()` restores native controls; do the same for this one.
  useEffect(() => {
    const form = name ? trigger.current?.closest("form") : null;
    if (!form) return;
    const reset = () => setOwn(initial);
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [name, initial]);

  return (
    <Radix.Root
      value={inner(current)}
      disabled={disabled}
      onValueChange={(next) => {
        // Radix may report "" while options are still loading; that is never a choice.
        if (!next) return;
        const chosen = next === NONE ? "" : next;
        setOwn(chosen);
        onChange?.(chosen);
      }}
      onOpenChange={(open) => !open && onBlur?.()}
    >
      <Radix.Trigger
        ref={trigger}
        {...aria}
        className={clsx(
          "inline-flex h-9 items-center justify-between gap-2 rounded-md border border-line bg-surface px-2.5 text-left text-sm",
          "hover:border-slate-300 disabled:bg-slate-50 disabled:text-muted aria-invalid:border-error data-[state=open]:border-primary",
          !className?.includes("w-auto") && "w-full",
          className,
        )}
      >
        {/* The label is rendered here so it is right even when options arrive late. */}
        <span className="truncate">
          <Radix.Value>{options.find((o) => o.value === current)?.label ?? "—"}</Radix.Value>
        </span>
        <Radix.Icon><ChevronDown className="size-4 shrink-0 text-muted" aria-hidden /></Radix.Icon>
      </Radix.Trigger>
      {name && <input type="hidden" name={name} value={current} />}
      <Radix.Portal>
        <Radix.Content
          position="popper"
          sideOffset={4}
          className="z-[70] max-h-[min(18rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-line bg-surface shadow-lg"
        >
          <Radix.ScrollUpButton className="flex justify-center py-1 text-muted"><ChevronUp className="size-4" /></Radix.ScrollUpButton>
          <Radix.Viewport className="p-1">
            {options.map((option) => (
              <Radix.Item
                key={option.value}
                value={inner(option.value)}
                className="relative flex cursor-pointer items-center rounded-md py-1.5 pr-8 pl-2.5 text-sm outline-none select-none data-[highlighted]:bg-slate-100 data-[state=checked]:font-medium data-[state=checked]:text-primary"
              >
                {option.icon && <span className="mr-2 flex" aria-hidden>{option.icon}</span>}
                <Radix.ItemText>{option.label}</Radix.ItemText>
                <Radix.ItemIndicator className="absolute right-2.5"><Check className="size-4" /></Radix.ItemIndicator>
              </Radix.Item>
            ))}
          </Radix.Viewport>
          <Radix.ScrollDownButton className="flex justify-center py-1 text-muted"><ChevronDown className="size-4" /></Radix.ScrollDownButton>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
