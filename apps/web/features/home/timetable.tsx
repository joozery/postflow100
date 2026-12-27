"use client";

import clsx from "clsx";
import { Play, Square } from "lucide-react";
import { useEffect, useState, type RefObject } from "react";
import { useI18n } from "@/lib/i18n";
import { BEAT_MS, type Sound } from "./sound";

const HOURS = [9, 10, 11, 12, 13, 14, 15, 16];
const ROWS = ["ttP1", "ttP2", "ttP3"] as const;
const FILL = ["bg-sky-300", "bg-blue-500", "bg-white"];
const START = ["0:0", "0:3", "0:6", "1:1", "1:4", "1:7", "2:2", "2:5"];
const time = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

/** A day of posting that can be played like a step sequencer. */
export function Timetable({ sound }: { sound: RefObject<Sound | null> }) {
  const { t } = useI18n();
  const [cells, setCells] = useState<ReadonlySet<string>>(() => new Set(START));
  const [head, setHead] = useState<number | null>(null);
  const playing = head !== null;

  useEffect(() => {
    if (head === null) return;
    ROWS.forEach((_, row) => { if (cells.has(`${row}:${head}`)) sound.current?.pluck(row); });
    // The last hour stays on the board a moment longer, then the day is over.
    const beat = sound.current?.untilBeat() ?? BEAT_MS;
    const wait = beat + BEAT_MS * (beat < BEAT_MS / 2 ? 2 : 1); // about two beats, landing on one
    const timer = setTimeout(() => setHead(head + 1 < HOURS.length ? head + 1 : null), wait);
    return () => clearTimeout(timer);
    // Changing a cell while playing must not restart the hour.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
          <span key={hour} aria-hidden className={clsx("pb-1 text-center text-xs tabular-nums sm:text-sm", head === i ? "font-bold text-white" : "text-blue-200/70")}>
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
                  onClick={() => { toggle(`${row}:${i}`); if (!on) sound.current?.pluck(row); }}
                  className={clsx(
                    "h-12 rounded-md border transition-[background-color,transform,opacity] duration-200 motion-reduce:transition-none sm:h-20",
                    on ? clsx("border-transparent", FILL[row]) : clsx("hover:border-blue-200/60 hover:bg-white/10", head === i ? "border-blue-200/50 bg-white/10" : "border-white/15"),
                    on && playing && head < i && "opacity-45",
                    now && "scale-[1.06]",
                  )}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <button type="button" disabled={!cells.size} onClick={() => setHead(playing ? null : 0)} className="inline-flex h-12 min-w-36 items-center justify-center gap-2 rounded-md bg-white px-5 font-semibold text-sidebar hover:bg-blue-100 disabled:opacity-40">
          {playing ? <Square className="size-4 fill-current" aria-hidden /> : <Play className="size-4 fill-current" aria-hidden />}{t(playing ? "home.ttStop" : "home.ttPlay")}
        </button>
        <button type="button" disabled={!cells.size} onClick={() => { setCells(new Set()); setHead(null); }} className="h-12 rounded-md px-4 font-medium text-blue-100 hover:bg-white/10 disabled:opacity-40">{t("home.ttClear")}</button>
        <p className="tabular-nums text-blue-100">{playing ? t("home.ttDone", { done, count: cells.size }) : t("home.ttCount", { count: cells.size })}</p>
      </div>
    </div>
  );
}
