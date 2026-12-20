import type { AppointmentView } from "./types";

// Análisis del historial de reservas para sugerir a qué clientes invitar a agendar.
// Frecuencia = mediana de días entre visitas completadas (acotada entre 7 y 120).
// Con una sola visita se asume el ciclo por defecto.

export const DEFAULT_CYCLE_DAYS = 30;
const DAY_MS = 86_400_000;

export type RebookStatus = "pronto" | "atrasado" | "inactivo";

export type ClientInsight = {
  client: AppointmentView["client"];
  visits: number;
  totalSpent: number;
  lastVisit: string;
  cycleDays: number;
  /** true si la frecuencia viene del historial (≥ 2 visitas) y no del valor por defecto. */
  cycleFromHistory: boolean;
  nextDue: string;
  /** Días respecto de la fecha estimada: negativo = faltan días, positivo = atrasado. */
  daysOverdue: number;
  status: RebookStatus;
  favoriteService: string;
  favoriteBarber: string;
};

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function mode(xs: string[]): string {
  const count = new Map<string, number>();
  for (const x of xs) count.set(x, (count.get(x) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/**
 * @param history citas del período (cualquier estado)
 * @param upcoming citas futuras confirmadas: esos clientes ya agendaron y se excluyen
 * @param windowDays incluir clientes cuya fecha estimada cae dentro de estos días
 */
export function rebookSuggestions(
  history: AppointmentView[],
  upcoming: AppointmentView[],
  now: Date,
  { windowDays = 7, defaultCycleDays = DEFAULT_CYCLE_DAYS }: { windowDays?: number; defaultCycleDays?: number } = {},
): ClientInsight[] {
  const booked = new Set(upcoming.filter((a) => a.status === "confirmada").map((a) => a.clientId));
  const byClient = new Map<string, AppointmentView[]>();
  for (const a of history) {
    if (a.status !== "completada" || new Date(a.startsAt) > now) continue;
    const list = byClient.get(a.clientId) ?? [];
    list.push(a);
    byClient.set(a.clientId, list);
  }

  const out: ClientInsight[] = [];
  for (const [clientId, visits] of byClient) {
    if (booked.has(clientId)) continue;
    visits.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const times = visits.map((v) => new Date(v.startsAt).getTime());
    const gaps = times.slice(1).map((t, i) => (t - times[i]) / DAY_MS);
    const fromHistory = gaps.length > 0;
    const cycle = Math.round(Math.min(120, Math.max(7, fromHistory ? median(gaps) : defaultCycleDays)));
    const last = times.at(-1)!;
    const nextDue = last + cycle * DAY_MS;
    const daysOverdue = Math.floor((now.getTime() - nextDue) / DAY_MS);
    if (daysOverdue < -windowDays) continue;
    out.push({
      client: visits[0].client,
      visits: visits.length,
      totalSpent: visits.reduce((s, v) => s + v.service.price, 0),
      lastVisit: new Date(last).toISOString(),
      cycleDays: cycle,
      cycleFromHistory: fromHistory,
      nextDue: new Date(nextDue).toISOString(),
      daysOverdue,
      status: daysOverdue > cycle ? "inactivo" : daysOverdue > 0 ? "atrasado" : "pronto",
      favoriteService: mode(visits.map((v) => v.service.name)),
      favoriteBarber: mode(visits.map((v) => v.barber.name)),
    });
  }
  // Primero los atrasados recientes (más recuperables), luego los que vienen pronto, al final los inactivos.
  const rank: Record<RebookStatus, number> = { atrasado: 0, pronto: 1, inactivo: 2 };
  return out.sort((a, b) => rank[a.status] - rank[b.status] || b.totalSpent - a.totalSpent);
}

export function rebookMessage(i: ClientInsight, shopName: string, bookingUrl: string): string {
  const name = i.client.name.split(" ")[0];
  return `Hola ${name}, ¿cómo estás? Ya van ${Math.max(1, Math.round((Date.now() - new Date(i.lastVisit).getTime()) / DAY_MS))} días desde tu último ${i.favoriteService.toLowerCase()} en ${shopName}. ¿Te agendamos con ${i.favoriteBarber}? Reserva aquí: ${bookingUrl}`;
}
