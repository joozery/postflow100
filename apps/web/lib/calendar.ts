/** Local-time helpers. Values use the `datetime-local` format: YYYY-MM-DDTHH:mm. */
const two = (n: number) => String(n).padStart(2, "0");

export const dayKey = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

export const toValue = (d: Date) => `${dayKey(d)}T${two(d.getHours())}:${two(d.getMinutes())}`;

/** Six weeks starting on Sunday, so the calendar never changes height. */
export function monthGrid(year: number, month: number): Date[] {
  const offset = new Date(year, month, 1).getDay();
  return Array.from({ length: 42 }, (_, i) => new Date(year, month, 1 - offset + i));
}

/** Same day of another month, clamped: 31 January + 1 month is the end of February. */
export function addMonths(date: Date, months: number): Date {
  const last = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate();
  return new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), last));
}

export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** The time proposed when a day is first picked: soon for today, 09:00 otherwise. */
export function defaultTime(day: Date, now: Date): Date {
  const result = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0);
  if (dayKey(day) !== dayKey(now)) return result;
  const soon = new Date(Math.ceil((now.getTime() + 10 * 60_000) / 300_000) * 300_000);
  // Never spill into tomorrow.
  return dayKey(soon) === dayKey(day) ? soon : new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 55);
}
