import { freeSlots, mergeSlots } from "./availability";
import { SHOP } from "./config";
import { normalizePhone } from "./phone";
import { addDays, isValidDay, todayInTz, weekdayOf, zonedToUtc } from "./time";
import { SlotTakenError, type AppointmentView, type Repo } from "./types";

export class BookingError extends Error {}

function dayBounds(day: string) {
  return { from: zonedToUtc(day, "00:00"), to: zonedToUtc(addDays(day, 1), "00:00") };
}

function assertBookableDay(day: string, now: Date) {
  if (!isValidDay(day)) throw new BookingError("Fecha inválida");
  const today = todayInTz(now);
  if (day < today || day > addDays(today, SHOP.bookingWindowDays)) {
    throw new BookingError("La fecha está fuera del rango de reservas");
  }
}

/** Horas libres por barbero para un servicio en un día. */
async function slotsByBarber(r: Repo, serviceId: string, barberId: string, day: string, now: Date, minLeadMin?: number) {
  const services = await r.listServices({ activeOnly: true });
  const service = services.find((s) => s.id === serviceId);
  if (!service) throw new BookingError("Servicio no disponible");
  const barbers = (await r.listBarbers({ activeOnly: true })).filter((b) => barberId === "any" || b.id === barberId);
  if (!barbers.length) throw new BookingError("Barbero no disponible");
  const { from, to } = dayBounds(day);
  const appts = await r.listAppointments({ from, to });
  const result = barbers.map((b) => {
    const busy = appts
      .filter((a) => a.barberId === b.id)
      .map((a) => ({ start: new Date(a.startsAt), end: new Date(a.endsAt) }));
    return { barber: b, load: busy.length, slots: freeSlots({ day, durationMin: service.durationMin, busy, now, minLeadMin }) };
  });
  return { service, result };
}

export async function availableSlots(
  r: Repo,
  q: { serviceId: string; barberId: string; day: string; now?: Date; minLeadMin?: number },
): Promise<string[]> {
  const now = q.now ?? new Date();
  assertBookableDay(q.day, now);
  const { result } = await slotsByBarber(r, q.serviceId, q.barberId, q.day, now, q.minLeadMin);
  return mergeSlots(result.map((x) => x.slots));
}

export type BookingInput = {
  serviceId: string;
  barberId: string; // id o "any"
  day: string;
  time: string;
  name: string;
  phone: string;
  email?: string | null;
  notes?: string | null;
};

/**
 * Crea la cita: valida el horario, asigna barbero si es "cualquiera"
 * (el con menos citas ese día), y crea o actualiza el cliente por teléfono.
 * `minLeadMin` permite que el panel agende con menos anticipación que la web.
 */
export async function bookAppointment(
  r: Repo,
  input: BookingInput,
  opts: { now?: Date; minLeadMin?: number } = {},
): Promise<AppointmentView> {
  const now = opts.now ?? new Date();
  assertBookableDay(input.day, now);
  const phone = normalizePhone(input.phone);
  if (!phone) throw new BookingError("Teléfono inválido");
  const name = input.name.trim();
  if (name.length < 2) throw new BookingError("Ingresa tu nombre");

  const { service, result } = await slotsByBarber(r, input.serviceId, input.barberId, input.day, now, opts.minLeadMin);
  const candidates = result.filter((x) => x.slots.includes(input.time)).sort((a, b) => a.load - b.load);
  if (!candidates.length) throw new SlotTakenError();

  let client = await r.findClientByPhone(phone);
  const email = input.email?.trim() || null;
  if (!client) {
    client = await r.createClient({ name, phone, email, notes: null });
  } else if (client.name !== name || (email && client.email !== email)) {
    await r.updateClient(client.id, { name, ...(email ? { email } : {}) });
  }

  const startsAt = zonedToUtc(input.day, input.time);
  const endsAt = new Date(startsAt.getTime() + service.durationMin * 60_000);
  for (const c of candidates) {
    try {
      const appt = await r.createAppointment({
        clientId: client.id,
        barberId: c.barber.id,
        serviceId: service.id,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        notes: input.notes?.trim() || null,
      });
      return (await r.getAppointment(appt.id))!;
    } catch (e) {
      if (!(e instanceof SlotTakenError)) throw e;
    }
  }
  throw new SlotTakenError();
}

/** Citas confirmadas que empiezan dentro de las próximas `hours` horas y aún no tienen recordatorio. */
export async function dueReminders(r: Repo, now: Date, hours: number = SHOP.reminderHoursBefore) {
  const appts = await r.listAppointments({ from: now, to: new Date(now.getTime() + hours * 3_600_000) });
  return appts.filter((a) => a.status === "confirmada" && !a.reminderSentAt && new Date(a.startsAt) > now);
}

/** Días ofrecidos en la reserva web. Hoy se marca cerrado si ya no alcanza la anticipación mínima antes del cierre. */
export function bookingDays(now: Date, count = 14): { day: string; closed: boolean }[] {
  const today = todayInTz(now);
  return Array.from({ length: count }, (_, i) => {
    const day = addDays(today, i);
    const h = SHOP.hours[weekdayOf(day)];
    const over = i === 0 && !!h && zonedToUtc(day, h.close).getTime() - (SHOP.minLeadMin + 15) * 60_000 < now.getTime();
    return { day, closed: !h || over };
  });
}
