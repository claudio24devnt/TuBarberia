import type { AppointmentView } from "../types";
import { buildMessage, templateParams, type NotificationKind } from "./messages";

// Envío de notificaciones. Los canales se activan por variables de entorno:
// - WhatsApp oficial (Meta Cloud API): WHATSAPP_PROVIDER=meta, WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID
// - WhatsApp vía Evolution API (no oficial): WHATSAPP_PROVIDER=evolution, EVOLUTION_API_URL, EVOLUTION_API_KEY, EVOLUTION_INSTANCE
// - Correo (Resend): RESEND_API_KEY, EMAIL_FROM
// Sin configuración, solo se registra en el log. Un fallo de envío nunca bloquea la reserva.

export type SendResult = { channel: string; ok: boolean; detail?: string };

const env = (k: string) => process.env[k]?.trim() || undefined;

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
}

const META_TEMPLATES: Record<NotificationKind, string> = {
  confirmacion: env("WHATSAPP_TEMPLATE_CONFIRMACION") ?? "confirmacion_cita",
  recordatorio: env("WHATSAPP_TEMPLATE_RECORDATORIO") ?? "recordatorio_cita",
  cancelacion: env("WHATSAPP_TEMPLATE_CANCELACION") ?? "cancelacion_cita",
};

async function sendWhatsApp(kind: NotificationKind, a: AppointmentView): Promise<SendResult | null> {
  const provider = env("WHATSAPP_PROVIDER");
  const to = a.client.phone.replace(/\D/g, "");
  if (provider === "meta") {
    const version = env("WHATSAPP_GRAPH_VERSION") ?? "v23.0";
    // Mensajes iniciados por el negocio requieren una plantilla aprobada por Meta.
    await post(
      `https://graph.facebook.com/${version}/${env("WHATSAPP_PHONE_NUMBER_ID")}/messages`,
      { Authorization: `Bearer ${env("WHATSAPP_TOKEN")}` },
      {
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: META_TEMPLATES[kind],
          language: { code: env("WHATSAPP_TEMPLATE_LANG") ?? "es" },
          components: [{ type: "body", parameters: templateParams(a).map((text) => ({ type: "text", text })) }],
        },
      },
    );
    return { channel: "whatsapp-meta", ok: true };
  }
  if (provider === "evolution") {
    await post(
      `${env("EVOLUTION_API_URL")}/message/sendText/${env("EVOLUTION_INSTANCE")}`,
      { apikey: env("EVOLUTION_API_KEY") ?? "" },
      { number: to, text: buildMessage(kind, a).text },
    );
    return { channel: "whatsapp-evolution", ok: true };
  }
  return null;
}

async function sendEmail(kind: NotificationKind, a: AppointmentView): Promise<SendResult | null> {
  const key = env("RESEND_API_KEY");
  if (!key || !a.client.email) return null;
  const msg = buildMessage(kind, a);
  await post(
    "https://api.resend.com/emails",
    { Authorization: `Bearer ${key}` },
    { from: env("EMAIL_FROM") ?? "TuBarbería <onboarding@resend.dev>", to: [a.client.email], subject: msg.subject, text: msg.text },
  );
  return { channel: "email", ok: true };
}

export async function notify(kind: NotificationKind, a: AppointmentView): Promise<SendResult[]> {
  const results: SendResult[] = [];
  for (const [channel, fn] of [
    ["whatsapp", sendWhatsApp],
    ["email", sendEmail],
  ] as const) {
    try {
      const r = await fn(kind, a);
      if (r) results.push(r);
    } catch (e) {
      results.push({ channel, ok: false, detail: e instanceof Error ? e.message : String(e) });
    }
  }
  console.info(`[notify] ${kind} cita=${a.id}`, results.length ? JSON.stringify(results) : "sin canales configurados");
  return results;
}
