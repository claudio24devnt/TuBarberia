import { describe, expect, it } from "vitest";
import { freeSlots, mergeSlots } from "@/lib/availability";
import { zonedToUtc } from "@/lib/time";

const hours = { 1: { open: "10:00", close: "12:00" } } as Record<number, { open: string; close: string } | null>;
const MONDAY = "2026-12-21";
const past = new Date("2026-12-01T00:00:00Z");

describe("freeSlots", () => {
  it("genera horas cada 15 min sin pasar el cierre", () => {
    const s = freeSlots({ day: MONDAY, durationMin: 30, busy: [], now: past, hours, stepMin: 15, minLeadMin: 0 });
    expect(s[0]).toBe("10:00");
    expect(s.at(-1)).toBe("11:30");
    expect(s).toHaveLength(7);
  });

  it("devuelve vacío si el local está cerrado", () => {
    expect(freeSlots({ day: "2026-12-20", durationMin: 30, busy: [], now: past, hours })).toEqual([]);
  });

  it("excluye horas que se cruzan con citas", () => {
    const busy = [{ start: zonedToUtc(MONDAY, "10:30"), end: zonedToUtc(MONDAY, "11:00") }];
    const s = freeSlots({ day: MONDAY, durationMin: 30, busy, now: past, hours, stepMin: 15, minLeadMin: 0 });
    expect(s).toEqual(["10:00", "11:00", "11:15", "11:30"]);
  });

  it("respeta la anticipación mínima", () => {
    const now = zonedToUtc(MONDAY, "10:20");
    const s = freeSlots({ day: MONDAY, durationMin: 30, busy: [], now, hours, stepMin: 15, minLeadMin: 60 });
    expect(s[0]).toBe("11:30");
  });
});

describe("mergeSlots", () => {
  it("une y ordena sin duplicados", () => {
    expect(mergeSlots([["11:00", "10:00"], ["10:00", "12:00"]])).toEqual(["10:00", "11:00", "12:00"]);
  });
});
