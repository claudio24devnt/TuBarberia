import { describe, expect, it } from "vitest";
import { rebookMessage, rebookSuggestions } from "@/lib/insights";
import type { AppointmentView } from "@/lib/types";

const now = new Date("2026-12-19T15:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();

let seq = 0;
function appt(clientId: string, startsAt: string, status: AppointmentView["status"] = "completada", service = "Corte", price = 10000): AppointmentView {
  seq++;
  return {
    id: `a${seq}`,
    clientId,
    barberId: "b1",
    serviceId: "s1",
    startsAt,
    endsAt: startsAt,
    status,
    notes: null,
    reminderSentAt: null,
    createdAt: startsAt,
    client: { id: clientId, name: `Cliente ${clientId}`, phone: "+56912345678", email: null },
    barber: { id: "b1", name: "Ana", color: "#000" },
    service: { id: "s1", name: service, durationMin: 30, price },
  };
}

describe("rebookSuggestions", () => {
  it("usa la mediana entre visitas y marca atrasado", () => {
    const h = [appt("c1", daysAgo(65)), appt("c1", daysAgo(43)), appt("c1", daysAgo(25))];
    const [s] = rebookSuggestions(h, [], now);
    expect(s.cycleDays).toBe(20); // gaps 22 y 18 → mediana 20
    expect(s.cycleFromHistory).toBe(true);
    expect(s.daysOverdue).toBe(5);
    expect(s.status).toBe("atrasado");
  });

  it("con una sola visita usa el ciclo por defecto", () => {
    const [s] = rebookSuggestions([appt("c1", daysAgo(27))], [], now);
    expect(s.cycleDays).toBe(30);
    expect(s.cycleFromHistory).toBe(false);
    expect(s.status).toBe("pronto");
  });

  it("excluye a quien ya tiene hora agendada", () => {
    const h = [appt("c1", daysAgo(40))];
    expect(rebookSuggestions(h, [appt("c1", daysAgo(-2), "confirmada")], now)).toEqual([]);
  });

  it("excluye a quien todavía no le toca (fuera de la ventana)", () => {
    expect(rebookSuggestions([appt("c1", daysAgo(5))], [], now)).toEqual([]);
  });

  it("ignora citas canceladas o no completadas", () => {
    expect(rebookSuggestions([appt("c1", daysAgo(40), "cancelada"), appt("c1", daysAgo(50), "no_asistio")], [], now)).toEqual([]);
  });

  it("marca inactivo si pasó más de un ciclo completo", () => {
    const [s] = rebookSuggestions([appt("c1", daysAgo(90))], [], now);
    expect(s.status).toBe("inactivo");
  });

  it("ordena atrasados primero y luego por gasto", () => {
    const h = [
      appt("pronto", daysAgo(26)),
      appt("atrasado-bajo", daysAgo(35), "completada", "Corte", 5000),
      appt("atrasado-alto", daysAgo(35), "completada", "Corte", 20000),
      appt("inactivo", daysAgo(100)),
    ];
    expect(rebookSuggestions(h, [], now).map((s) => s.client.id)).toEqual(["atrasado-alto", "atrasado-bajo", "pronto", "inactivo"]);
  });

  it("servicio favorito es el más frecuente", () => {
    const h = [appt("c1", daysAgo(90), "completada", "Fade"), appt("c1", daysAgo(60), "completada", "Barba"), appt("c1", daysAgo(31), "completada", "Fade")];
    const [s] = rebookSuggestions(h, [], now);
    expect(s.favoriteService).toBe("Fade");
    expect(rebookMessage(s, "TuBarbería", "https://x/reservar")).toContain("fade");
  });
});
