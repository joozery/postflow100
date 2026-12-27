"use client";

import clsx from "clsx";
import { Play, Square } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";

const HOURS = [9, 10, 11, 12, 13, 14, 15, 16];
const ROWS = ["ttP1", "ttP2", "ttP3"] as const;
const FILL = ["bg-[#7fa6e6]", "bg-[#3b6fd4]", "bg-[#7fb79d]"];
const HOUR_MS = 700;
const START = ["0:0", "0:3", "0:6", "1:1", "1:4", "1:7", "2:2", "2:5"];
const time = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

/** A day of posting that can be planned and then watched. */
export function Timetable() {
  const { t } = useI18n();
  const [cells, setCells] = useState<ReadonlySet<string>>(() => new Set(START));
  const [head, setHead] = useState<number | null>(null);
  const playing = head !== null;

  useEffect(() => {
    if (head === null) return;
    // The last hour stays on the board a moment longer, then the day is over.
    const timer = setTimeout(() => setHead(head + 1 < HOURS.length ? head + 1 : null), HOUR_MS);
    return () => clearTimeout(timer);
  }, [head]);

  const toggle = (id: string) => setCells((old) => {
    const next = new Set(old);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const done = playing ? [...cells].filter((id) => Number(id.split(":")[1]) <= head).length : 0;

  return (
    <div>
      <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-[9.5rem_repeat(8,1fr)] sm:gap-2.5">
        <span className="hidden sm:block" />
        {HOURS.map((hour, i) => (
          <span key={hour} aria-hidden className={clsx("pb-1 text-center text-xs tabular-nums sm:text-sm", head === i ? "font-bold text-primary" : "text-muted")}>
            {hour}<span className="hidden sm:inline">:00</span>
          </span>
        ))}
        {ROWS.map((key, row) => (
          <div key={key} role="group" aria-label={t(`home.${key}`)} className="contents">
            <span className="col-span-8 mt-2 self-center text-sm font-medium sm:col-span-1 sm:mt-0 sm:text-base">{t(`home.${key}`)}</span>
            {HOURS.map((hour, i) => {
              const on = cells.has(`${row}:${i}`);
              const now = on && head === i;
              return (
                <button
                  key={hour}
                  type="button"
                  aria-pressed={on}
                  aria-label={t("home.ttCell", { property: t(`home.${key}`), time: time(hour) })}
                  onClick={() => toggle(`${row}:${i}`)}
                  className={clsx(
                    "h-11 rounded-md border transition-[background-color,opacity] duration-300 motion-reduce:transition-none sm:h-14",
                    on ? clsx("border-transparent", FILL[row]) : clsx("hover:border-slate-400", head === i ? "border-blue-300 bg-blue-50" : "border-line bg-bg"),
                    on && playing && head < i && "opacity-35",
                    now && "ring-2 ring-primary ring-offset-2",
                  )}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <button type="button" disabled={!cells.size} onClick={() => setHead(playing ? null : 0)} className="inline-flex h-11 min-w-36 items-center justify-center gap-2 rounded-md border border-line bg-surface px-5 font-medium hover:bg-slate-50 disabled:opacity-40">
          {playing ? <Square className="size-4 fill-current" aria-hidden /> : <Play className="size-4 fill-current" aria-hidden />}{t(playing ? "home.ttStop" : "home.ttPlay")}
        </button>
        <button type="button" disabled={!cells.size} onClick={() => { setCells(new Set()); setHead(null); }} className="h-11 rounded-md px-4 font-medium text-muted hover:bg-slate-100 disabled:opacity-40">{t("home.ttClear")}</button>
        <p className="text-sm tabular-nums text-muted">{playing ? t("home.ttDone", { done, count: cells.size }) : t("home.ttCount", { count: cells.size })}</p>
      </div>
    </div>
  );
}
