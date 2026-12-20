import { NextResponse, type NextRequest } from "next/server";
import { availableSlots, BookingError } from "@/lib/booking";
import { checkBotKey } from "@/lib/bot-auth";
import { repo } from "@/lib/data";

// GET /api/bot/disponibilidad?serviceId=...&barberId=any&day=YYYY-MM-DD
export async function GET(request: NextRequest) {
  const denied = checkBotKey(request);
  if (denied) return denied;
  const p = request.nextUrl.searchParams;
  const serviceId = p.get("serviceId") ?? "";
  const barberId = p.get("barberId") ?? "any";
  const day = p.get("day") ?? "";
  try {
    const slots = await availableSlots(repo(), { serviceId, barberId, day });
    return NextResponse.json({ day, slots });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
