import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

/** Valida la cabecera x-api-key de las llamadas del bot (n8n). Devuelve una respuesta de error o null. */
export function checkBotKey(request: NextRequest): NextResponse | null {
  const expected = process.env.BOT_API_KEY;
  const got = request.headers.get("x-api-key") ?? "";
  if (!expected) return NextResponse.json({ error: "BOT_API_KEY no configurada" }, { status: 503 });
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  return null;
}
