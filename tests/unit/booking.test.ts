import { beforeEach, describe, expect, it } from "vitest";
import { availableSlots, bookAppointment, BookingError, dueReminders } from "@/lib/booking";
import { memoryRepo as r, resetMemoryStore } from "@/lib/data/memory";
import { normalizePhone } from "@/lib/phone";
import { zonedToUtc } from "@/lib/time";
import { SlotTakenError } from "@/lib/types";

// Lunes 21-12-2026; "ahora" es el viernes anterior.
const DAY = "2026-12-21";
const now = new Date("2026-12-18T12:00:00Z");

async function setup() {
  resetMemoryStore(true);
  const a = await r.createBarber({ name: "Ana", phone: null, email: null, color: "#000000", active: true });
  const b = await r.createBarber({ name: "Beto", phone: null, email: null, color: "#111111", active: true });
  const s = await r.createService({ name: "Corte", description: null, durationMin: 30, price: 10000, active: true });
  return { a, b, s };
}

const base = { name: "Cliente Uno", phone: "912345678" };

describe("reservas", () => {
  let ids: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    ids = await setup();
  });

  it("crea la cita y el cliente con teléfono normalizado", async () => {
    const appt = await bookAppointment(r, { ...base, serviceId: ids.s.id, barberId: ids.a.id, day: DAY, time: "10:00" }, { now });
    expect(appt.client.phone).toBe("+56912345678");
    expect(appt.startsAt).toBe(zonedToUtc(DAY, "10:00").toISOString());
    expect(new Date(appt.endsAt).getTime() - new Date(appt.startsAt).getTime()).toBe(30 * 60_000);
  });

  it("no permite reservar dos veces el mismo barbero y hora", async () => {
    const q = { ...base, serviceId: ids.s.id, barberId: ids.a.id, day: DAY, time: "10:00" };
    await bookAppointment(r, q, { now });
    await expect(bookAppointment(r, { ...q, phone: "987654321" }, { now })).rejects.toBeInstanceOf(SlotTakenError);
  });

  it("'cualquiera' asigna al barbero libre", async () => {
    const q = { ...base, serviceId: ids.s.id, barberId: "any", day: DAY, time: "10:00" };
    const first = await bookAppointment(r, q, { now });
    const second = await bookAppointment(r, { ...q, phone: "987654321" }, { now });
    expect(new Set([first.barber.id, second.barber.id]).size).toBe(2);
    await expect(bookAppointment(r, { ...q, phone: "911111111" }, { now })).rejects.toBeInstanceOf(SlotTakenError);
  });

  it("la hora ocupada desaparece de la disponibilidad", async () => {
    await bookAppointment(r, { ...base, serviceId: ids.s.id, barberId: ids.a.id, day: DAY, time: "10:00" }, { now });
    const slots = await availableSlots(r, { serviceId: ids.s.id, barberId: ids.a.id, day: DAY, now });
    expect(slots).not.toContain("10:00");
    expect(slots).not.toContain("09:45");
    expect(slots).toContain("10:30");
  });

  it("reutiliza el cliente existente por teléfono", async () => {
    await bookAppointment(r, { ...base, serviceId: ids.s.id, barberId: ids.a.id, day: DAY, time: "10:00" }, { now });
    await bookAppointment(r, { ...base, phone: "+56 9 1234 5678", serviceId: ids.s.id, barberId: ids.a.id, day: DAY, time: "11:00" }, { now });
    expect(await r.listClients()).toHaveLength(1);
  });

  it("rechaza fechas pasadas y teléfonos inválidos", async () => {
    await expect(
      bookAppointment(r, { ...base, serviceId: ids.s.id, barberId: "any", day: "2026-12-01", time: "10:00" }, { now }),
    ).rejects.toBeInstanceOf(BookingError);
    await expect(
      bookAppointment(r, { ...base, phone: "123", serviceId: ids.s.id, barberId: "any", day: DAY, time: "10:00" }, { now }),
    ).rejects.toBeInstanceOf(BookingError);
  });

  it("una cita cancelada libera el horario", async () => {
    const q = { ...base, serviceId: ids.s.id, barberId: ids.a.id, day: DAY, time: "10:00" };
    const appt = await bookAppointment(r, q, { now });
    await r.updateAppointmentStatus(appt.id, "cancelada");
    await expect(bookAppointment(r, { ...q, phone: "987654321" }, { now })).resolves.toBeTruthy();
  });
});

describe("recordatorios", () => {
  it("devuelve solo citas confirmadas en las próximas 24 h sin recordatorio", async () => {
    const { a, s } = await setup();
    const q = { ...base, serviceId: s.id, barberId: a.id, day: DAY };
    const soon = await bookAppointment(r, { ...q, time: "10:00" }, { now });
    await bookAppointment(r, { ...q, time: "11:00", phone: "987654321" }, { now });
    const sent = await bookAppointment(r, { ...q, time: "12:00", phone: "922222222" }, { now });
    await r.markReminderSent(sent.id, now);
    const later = await bookAppointment(r, { ...q, day: "2026-12-23", time: "10:00", phone: "933333333" }, { now });
    const cancelled = await bookAppointment(r, { ...q, time: "13:00", phone: "944444444" }, { now });
    await r.updateAppointmentStatus(cancelled.id, "cancelada");

    const due = await dueReminders(r, zonedToUtc("2026-12-20", "12:00"), 24);
    const dueIds = due.map((x) => x.id);
    expect(dueIds).toContain(soon.id);
    expect(dueIds).toHaveLength(2);
    expect(dueIds).not.toContain(later.id);
  });
});

describe("normalizePhone", () => {
  it.each([
    ["912345678", "+56912345678"],
    ["+56 9 1234 5678", "+56912345678"],
    ["56912345678", "+56912345678"],
    ["12345678", "+56912345678"],
    ["123", null],
  ])("%s → %s", (input, out) => {
    expect(normalizePhone(input)).toBe(out);
  });
});
