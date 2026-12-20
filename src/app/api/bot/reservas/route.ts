import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { bookAppointment, BookingError } from "@/lib/booking";
import { checkBotKey } from "@/lib/bot-auth";
import { repo } from "@/lib/data";
import { notify } from "@/lib/notifications";
import { SlotTakenError } from "@/lib/types";

const schema = z.object({
  serviceId: z.string().min(1),
  barberId: z.string().default("any"),
  day: z.string(),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  name: z.string().min(2).max(80),
  phone: z.string().max(30),
  email: z.string().optional(),
  notes: z.string().max(300).optional(),
});

// POST /api/bot/reservas — crea una cita desde el bot y envía la confirmación.
export async function POST(request: NextRequest) {
  const denied = checkBotKey(request);
  if (denied) return denied;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos", issues: parsed.error.issues }, { status: 400 });
  try {
    const appt = await bookAppointment(repo(), parsed.data);
    await notify("confirmacion", appt);
    return NextResponse.json(
      { id: appt.id, startsAt: appt.startsAt, barber: appt.barber.name, service: appt.service.name },
      { status: 201 },
    );
  } catch (e) {
    if (e instanceof SlotTakenError) return NextResponse.json({ error: e.message }, { status: 409 });
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
