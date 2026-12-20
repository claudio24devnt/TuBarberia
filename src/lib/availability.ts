import { SHOP } from "./config";
import { minutesToTime, timeToMinutes, weekdayOf, zonedToUtc } from "./time";

export type Interval = { start: Date; end: Date };

export type SlotQuery = {
  day: string;
  durationMin: number;
  busy: Interval[];
  now: Date;
  hours?: Record<number, { open: string; close: string } | null>;
  stepMin?: number;
  minLeadMin?: number;
  tz?: string;
};

export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Horas de inicio (HH:mm) libres para un barbero en un día. */
export function freeSlots(q: SlotQuery): string[] {
  const hours = (q.hours ?? SHOP.hours)[weekdayOf(q.day)];
  if (!hours) return [];
  const step = q.stepMin ?? SHOP.slotStepMin;
  const lead = (q.minLeadMin ?? SHOP.minLeadMin) * 60_000;
  const open = timeToMinutes(hours.open);
  const close = timeToMinutes(hours.close);
  const out: string[] = [];
  for (let m = open; m + q.durationMin <= close; m += step) {
    const time = minutesToTime(m);
    const start = zonedToUtc(q.day, time, q.tz);
    const slot = { start, end: new Date(start.getTime() + q.durationMin * 60_000) };
    if (start.getTime() < q.now.getTime() + lead) continue;
    if (q.busy.some((b) => overlaps(slot, b))) continue;
    out.push(time);
  }
  return out;
}

/** Une las horas libres de varios barberos (para "cualquier barbero"). */
export function mergeSlots(lists: string[][]): string[] {
  return [...new Set(lists.flat())].sort();
}
