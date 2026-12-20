import { SHOP } from "../config";
import { formatDayLong, formatTime, toZoned } from "../time";
import type { AppointmentView } from "../types";

export type NotificationKind = "confirmacion" | "recordatorio" | "cancelacion";

/** Parámetros en el orden que usan las plantillas de WhatsApp: {{1}} nombre, {{2}} servicio, {{3}} barbero, {{4}} día, {{5}} hora. */
export function templateParams(a: AppointmentView): string[] {
  const firstName = a.client.name.split(" ")[0];
  return [firstName, a.service.name, a.barber.name, formatDayLong(toZoned(new Date(a.startsAt)).day), formatTime(a.startsAt)];
}

export function buildMessage(kind: NotificationKind, a: AppointmentView): { subject: string; text: string } {
  const [name, service, barber, day, time] = templateParams(a);
  const where = SHOP.address ? ` en ${SHOP.address}` : "";
  switch (kind) {
    case "confirmacion":
      return {
        subject: `Tu hora en ${SHOP.name} está confirmada`,
        text: `Hola ${name}, tu hora en ${SHOP.name} quedó confirmada: ${service} con ${barber}, el ${day.toLowerCase()} a las ${time}${where}. Si necesitas cambiarla, responde este mensaje.`,
      };
    case "recordatorio":
      return {
        subject: `Recordatorio: tu hora en ${SHOP.name}`,
        text: `Hola ${name}, te recordamos tu hora en ${SHOP.name}: ${service} con ${barber}, el ${day.toLowerCase()} a las ${time}. ¡Te esperamos!`,
      };
    case "cancelacion":
      return {
        subject: `Tu hora en ${SHOP.name} fue cancelada`,
        text: `Hola ${name}, tu hora del ${day.toLowerCase()} a las ${time} en ${SHOP.name} fue cancelada. Puedes reservar otra cuando quieras.`,
      };
  }
}
