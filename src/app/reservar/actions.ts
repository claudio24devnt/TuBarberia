"use server";

import { z } from "zod";
import { availableSlots, bookAppointment, BookingError } from "@/lib/booking";
import { repo } from "@/lib/data";
import { notify } from "@/lib/notifications";
import { formatDayLong, formatTime, toZoned } from "@/lib/time";
import { SlotTakenError } from "@/lib/types";

export async function publicSlotsAction(serviceId: string, barberId: string, day: string): Promise<string[]> {
  try {
    return await availableSlots(repo(), { serviceId, barberId, day });
  } catch {
    return [];
  }
}

export type BookingResult =
  | { ok: true; summary: { service: string; barber: string; day: string; time: string; name: string } }
  | { ok: false; error: string };

const schema = z.object({
  serviceId: z.string().min(1),
  barberId: z.string().min(1),
  day: z.string(),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Elige una hora"),
  name: z.string().max(80),
  phone: z.string().max(30),
  email: z.union([z.literal(""), z.email("Correo inválido")]).optional(),
  notes: z.string().max(300).optional(),
  website: z.string().max(0).optional(), // honeypot anti-bots
});

export async function publicBookAction(input: z.input<typeof schema>): Promise<BookingResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  try {
    const { website, ...data } = parsed.data;
    if (website) return { ok: false, error: "Solicitud inválida" };
    const appt = await bookAppointment(repo(), data);
    await notify("confirmacion", appt);
    return {
      ok: true,
      summary: {
        service: appt.service.name,
        barber: appt.barber.name,
        day: formatDayLong(toZoned(new Date(appt.startsAt)).day),
        time: formatTime(appt.startsAt),
        name: appt.client.name.split(" ")[0],
      },
    };
  } catch (e) {
    if (e instanceof SlotTakenError) return { ok: false, error: "Esa hora se acaba de tomar. Elige otra, por favor." };
    if (e instanceof BookingError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "No pudimos completar la reserva. Intenta de nuevo." };
  }
}
