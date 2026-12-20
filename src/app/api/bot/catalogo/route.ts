import { NextResponse, type NextRequest } from "next/server";
import { checkBotKey } from "@/lib/bot-auth";
import { SHOP } from "@/lib/config";
import { repo } from "@/lib/data";

// Para el bot de WhatsApp (n8n): servicios, barberos y horario del local.
export async function GET(request: NextRequest) {
  const denied = checkBotKey(request);
  if (denied) return denied;
  const r = repo();
  const [services, barbers] = await Promise.all([r.listServices({ activeOnly: true }), r.listBarbers({ activeOnly: true })]);
  return NextResponse.json({
    shop: { name: SHOP.name, address: SHOP.address, hours: SHOP.hours, timezone: SHOP.timezone },
    services: services.map(({ id, name, description, durationMin, price }) => ({ id, name, description, durationMin, price })),
    barbers: barbers.map(({ id, name }) => ({ id, name })),
  });
}
