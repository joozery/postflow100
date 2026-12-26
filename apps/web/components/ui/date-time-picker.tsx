"use client";

import clsx from "clsx";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover } from "radix-ui";
import { useRef, useState, type KeyboardEvent } from "react";
import { addDays, addMonths, dayKey, defaultTime, monthGrid, toValue } from "@/lib/calendar";
import { useI18n } from "@/lib/i18n";
import { Button } from "./button";
import { Select } from "./select";

interface Props {
  value: string; // "" or YYYY-MM-DDTHH:mm in local time
  onChange: (value: string) => void;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

const range = (length: number, step = 1) => Array.from({ length }, (_, i) => String(i * step).padStart(2, "0"));
const HOURS = range(24);
const MINUTES = range(12, 5);

/** Picks a future date and time. */
export function DateTimePicker({ value, onChange, ...aria }: Props) {
  const { t, lang } = useI18n();
  const locale = lang === "th" ? "th-TH" : "en-GB";
  const selected = value ? new Date(value) : null;
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [cursor, setCursor] = useState(() => selected ?? new Date());
  const grid = useRef<HTMLDivElement>(null);
  const today = dayKey(now);
  const past = (day: Date) => dayKey(day) < today;

  const format = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, options).format(date);

  const choose = (day: Date) => {
    if (past(day)) return;
    const time = selected ?? defaultTime(day, now);
    onChange(toValue(new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes())));
    setCursor(day);
  };
  const setTime = (hours: number, minutes: number) => {
    const day = selected ?? (past(cursor) ? now : cursor);
    onChange(toValue(new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes)));
  };

  const move = (event: KeyboardEvent) => {
    const steps: Record<string, Date> = {
      ArrowLeft: addDays(cursor, -1), ArrowRight: addDays(cursor, 1),
      ArrowUp: addDays(cursor, -7), ArrowDown: addDays(cursor, 7),
      PageUp: addMonths(cursor, -1), PageDown: addMonths(cursor, 1),
    };
    const next = steps[event.key];
    if (!next) return;
    event.preventDefault();
    if (past(next)) return;
    setCursor(next);
    requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>(`[data-day="${dayKey(next)}"]`)?.focus());
  };

  const current = selected ?? defaultTime(past(cursor) ? now : cursor, now);
  const minutes = String(current.getMinutes()).padStart(2, "0");
  const firstMonth = cursor.getFullYear() === now.getFullYear() && cursor.getMonth() === now.getMonth();

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          const moment = new Date();
          setNow(moment);
          setCursor(selected && selected > moment ? selected : moment);
        }
      }}
    >
      <Popover.Trigger
        {...aria}
        className="inline-flex h-9 w-full items-center justify-between gap-2 rounded-md border border-line bg-surface px-2.5 text-left text-sm hover:border-slate-300 aria-invalid:border-error data-[state=open]:border-primary"
      >
        <span className={clsx("truncate", !selected && "text-muted")}>
          {selected ? format(selected, { dateStyle: "long", timeStyle: "short" }) : t("date.choose")}
        </span>
        <CalendarDays className="size-4 shrink-0 text-muted" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          collisionPadding={8}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            grid.current?.querySelector<HTMLButtonElement>("[tabindex='0']")?.focus();
          }}
          className="z-[60] max-h-[var(--radix-popover-content-available-height)] w-72 overflow-y-auto rounded-lg border border-line bg-surface p-3 shadow-lg"
        >
          <div className="mb-2 flex items-center justify-between">
            <Button size="sm" variant="ghost" disabled={firstMonth} aria-label={t("date.prevMonth")} onClick={() => {
              const previous = addMonths(cursor, -1);
              setCursor(past(previous) ? now : previous);
            }}>
              <ChevronLeft className="size-4" />
            </Button>
            <p className="font-semibold" aria-live="polite">{format(cursor, { month: "long", year: "numeric" })}</p>
            <Button size="sm" variant="ghost" aria-label={t("date.nextMonth")} onClick={() => setCursor(addMonths(cursor, 1))}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <div className="grid grid-cols-7 text-center text-xs text-muted" aria-hidden>
            {monthGrid(2026, 10).slice(0, 7).map((d) => <span key={d.getDay()} className="py-1">{format(d, { weekday: "narrow" })}</span>)}
          </div>
          <div ref={grid} role="group" aria-label={format(cursor, { month: "long", year: "numeric" })} onKeyDown={move} className="grid grid-cols-7 gap-0.5">
            {monthGrid(cursor.getFullYear(), cursor.getMonth()).map((day) => {
              const key = dayKey(day);
              const isSelected = !!selected && key === dayKey(selected);
              return (
                <button
                  key={key}
                  type="button"
                  data-day={key}
                  disabled={past(day)}
                  tabIndex={key === dayKey(cursor) ? 0 : -1}
                  aria-label={format(day, { dateStyle: "full" })}
                  aria-pressed={isSelected}
                  onClick={() => choose(day)}
                  className={clsx(
                    "h-8 rounded-md text-sm disabled:text-slate-300",
                    isSelected ? "bg-primary font-semibold text-white" : "enabled:hover:bg-slate-100",
                    !isSelected && day.getMonth() !== cursor.getMonth() && "text-slate-400",
                    !isSelected && key === today && "font-semibold text-primary ring-1 ring-primary ring-inset",
                  )}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
            <Select aria-label={t("date.hour")} className="w-auto" value={String(current.getHours()).padStart(2, "0")}
              options={HOURS.map((h) => ({ value: h, label: h }))} onChange={(h) => setTime(Number(h), current.getMinutes())} />
            <span aria-hidden>:</span>
            <Select aria-label={t("date.minute")} className="w-auto" value={minutes}
              options={(MINUTES.includes(minutes) ? MINUTES : [...MINUTES, minutes].sort()).map((m) => ({ value: m, label: m }))}
              onChange={(m) => setTime(current.getHours(), Number(m))} />
            <Button size="sm" variant="primary" className="ml-auto" disabled={!selected} onClick={() => setOpen(false)}>{t("common.confirm")}</Button>
          </div>
          {selected && selected <= now && <p role="alert" className="mt-2 text-xs text-error">{t("error.INVALID_SCHEDULE")}</p>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
