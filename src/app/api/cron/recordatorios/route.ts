import { NextResponse, type NextRequest } from "next/server";
import { dueReminders } from "@/lib/booking";
import { repo } from "@/lib/data";
import { notify } from "@/lib/notifications";

// Envía recordatorios de las citas de las próximas 24 h.
// Lo llama cada hora el workflow `recordatorios.yml` de GitHub Actions (Vercel Hobby solo permite cron diario).
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const r = repo();
  const now = new Date();
  const due = await dueReminders(r, now);
  let sent = 0;
  const failed: string[] = [];
  for (const a of due) {
    const results = await notify("recordatorio", a);
    // Se marca como enviado si al menos un canal funcionó, o si no hay canales (para no reintentar en bucle).
    if (!results.length || results.some((x) => x.ok)) {
      await r.markReminderSent(a.id, now);
      sent++;
    } else {
      failed.push(a.id);
    }
  }
  return NextResponse.json({ checked: due.length, sent, failed });
}
