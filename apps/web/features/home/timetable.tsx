"use client";

import clsx from "clsx";
import { Building2, Check, House, LandPlot, Play, Plus, Square } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";

const HOURS = [9, 10, 11, 12, 13, 14, 15, 16];
const ROWS = [
  { key: "ttP1", Icon: House, fill: "bg-[#4a86e0] text-[#0b1730]" },
  { key: "ttP2", Icon: Building2, fill: "bg-[#b9d9f0] text-[#0f1f3d]" },
  { key: "ttP3", Icon: LandPlot, fill: "bg-white text-[#0f1f3d]" },
] as const;
const HOUR_MS = 900;
const START = ["0:0", "0:3", "0:6", "1:1", "1:4", "1:7", "2:2", "2:5"];
const time = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

/** A day of posting that can be planned on the left and then watched, in order, on the right. */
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
  const order = HOURS.flatMap((hour, i) => ROWS.flatMap((row, r) => (cells.has(`${r}:${i}`) ? [{ id: `${r}:${i}`, hour, i, row }] : [])));
  const done = playing ? order.filter((item) => item.i <= head).length : 0;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex flex-col rounded-2xl bg-[linear-gradient(135deg,#1d4785,#14284d)] p-4 text-white shadow-[0_24px_60px_-28px_#0f1f3d99] sm:p-7">
        <div className="sm:pl-44" aria-hidden>
          <div className="grid grid-cols-8 gap-1 sm:gap-2">
            {HOURS.map((hour, i) => (
              <span key={hour} className="grid justify-items-center gap-2.5 text-sm tabular-nums">
                <span className={clsx("rounded-md px-1.5 py-0.5 transition-colors duration-300", head === i ? "bg-white font-semibold text-[#0f1f3d]" : "text-blue-100")}>{hour}<span className="hidden xl:inline">:00</span></span>
              </span>
            ))}
          </div>
          <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/15">
            <div className={clsx("h-full origin-left bg-[#b9d9f0] motion-reduce:transition-none", playing && "transition-transform duration-700 ease-linear")} style={{ transform: `scaleX(${playing ? (head + 0.5) / HOURS.length : 0})` }} />
          </div>
        </div>
        <div className="mt-5 space-y-5 sm:space-y-3">
          {ROWS.map(({ key, Icon, fill }, r) => (
            <div key={key} role="group" aria-label={t(`home.${key}`)} className="sm:flex sm:items-center">
              <p className="mb-2 flex items-center gap-2.5 font-medium sm:mb-0 sm:w-44 sm:shrink-0 sm:pr-3"><Icon className="size-5 shrink-0 text-[#b9d9f0]" aria-hidden />{t(`home.${key}`)}</p>
              <div className="grid flex-1 grid-cols-8 gap-1 sm:gap-2">
                {HOURS.map((hour, i) => {
                  const on = cells.has(`${r}:${i}`);
                  const posted = on && playing && i <= head;
                  return (
                    <button
                      key={hour}
                      type="button"
                      aria-pressed={on}
                      aria-label={t("home.ttCell", { property: t(`home.${key}`), time: time(hour) })}
                      onClick={() => toggle(`${r}:${i}`)}
                      className={clsx(
                        "group grid h-14 place-items-center rounded-lg text-sm font-semibold tabular-nums transition-[background-color,scale] duration-300 motion-reduce:transition-none sm:h-16",
                        on ? fill : clsx("text-white hover:bg-white/20", head === i ? "bg-white/15" : "bg-white/10"),
                        on && head === i && "scale-110",
                      )}
                    >
                      {posted ? <Check className="size-5" strokeWidth={3} aria-hidden /> : on ? <span>{hour}<span className="hidden xl:inline">:00</span></span> : <Plus className="size-4 opacity-40 group-hover:opacity-100" aria-hidden />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-7 flex flex-wrap items-center gap-3 lg:mt-auto lg:pt-7">
          <button type="button" disabled={!cells.size} onClick={() => setHead(playing ? null : 0)} className="inline-flex h-12 min-w-40 items-center justify-center gap-2 rounded-lg bg-white px-5 font-semibold text-[#0f1f3d] hover:bg-[#dfe9f5] disabled:opacity-40">
            {playing ? <Square className="size-4 fill-current" aria-hidden /> : <Play className="size-4 fill-current" aria-hidden />}{t(playing ? "home.ttStop" : "home.ttPlay")}
          </button>
          <button type="button" onClick={() => { setCells(new Set(cells.size ? [] : START)); setHead(null); }} className="h-12 rounded-lg px-4 font-medium text-blue-100 hover:bg-white/15">{t(cells.size ? "home.ttClear" : "home.ttSample")}</button>
        </div>
      </div>

      <div className="flex flex-col rounded-2xl bg-white p-5 text-[#0f1f3d] shadow-[0_24px_60px_-28px_#0f1f3d99] sm:p-6">
        <h3 className="text-lg font-semibold">{t("home.ttOrder")}</h3>
        <p className="text-sm tabular-nums text-slate-600">{playing ? t("home.ttDone", { done, count: cells.size }) : t("home.ttCount", { count: cells.size })}</p>
        {order.length ? (
          <ol tabIndex={0} aria-label={t("home.ttOrder")} className="mt-3 max-h-[22rem] overflow-y-auto">
            {order.map(({ id, hour, i, row }) => {
              const posted = playing && i <= head;
              return (
                <li key={id} className="flex h-11 items-center gap-3 border-t border-line text-sm">
                  <span className="w-11 shrink-0 font-semibold tabular-nums">{time(hour)}</span>
                  <span className="min-w-0 flex-1 truncate">{t(`home.${row.key}`)}</span>
                  <span className={clsx("inline-flex shrink-0 items-center gap-1 transition-colors duration-300", posted ? "font-semibold text-[#2a5fb8]" : "text-slate-500")}>{posted && <Check className="size-4" strokeWidth={3} aria-hidden />}{t(posted ? "home.ttPosted" : "home.ttWaiting")}</span>
                </li>
              );
            })}
          </ol>
        ) : <p className="mt-3 border-t border-line pt-4 text-slate-600">{t("home.ttEmpty")}</p>}
      </div>
    </div>
  );
}
