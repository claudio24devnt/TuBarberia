import { describe, expect, it } from "vitest";
import { addDays, formatCLP, toZoned, weekdayOf, zonedToUtc } from "@/lib/time";

describe("zona horaria America/Santiago", () => {
  it("convierte hora local de invierno (UTC-4) a UTC", () => {
    expect(zonedToUtc("2026-07-15", "10:00").toISOString()).toBe("2026-07-15T14:00:00.000Z");
  });

  it("convierte hora local de verano (UTC-3) a UTC", () => {
    expect(zonedToUtc("2026-12-15", "10:00").toISOString()).toBe("2026-12-15T13:00:00.000Z");
  });

  it("ida y vuelta conserva día y hora", () => {
    const d = zonedToUtc("2026-12-31", "19:45");
    expect(toZoned(d)).toMatchObject({ day: "2026-12-31", time: "19:45", weekday: 4 });
  });

  it("toZoned cambia de día cerca de medianoche UTC", () => {
    expect(toZoned(new Date("2026-12-20T02:30:00Z")).day).toBe("2026-12-19");
  });
});

describe("utilidades de fecha", () => {
  it("addDays cruza meses y años", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("weekdayOf", () => {
    expect(weekdayOf("2026-12-20")).toBe(0); // domingo
    expect(weekdayOf("2026-12-21")).toBe(1);
  });

  it("formatCLP sin decimales", () => {
    expect(formatCLP(12000).replace(/\s/g, "")).toBe("$12.000");
  });
});
