import { afterEach, describe, expect, it, vi } from "vitest";
import { notify } from "@/lib/notifications";
import { buildMessage, templateParams } from "@/lib/notifications/messages";
import type { AppointmentView } from "@/lib/types";

const appt: AppointmentView = {
  id: "a1",
  clientId: "c1",
  barberId: "b1",
  serviceId: "s1",
  startsAt: "2026-12-21T13:00:00.000Z", // 10:00 en Santiago (verano)
  endsAt: "2026-12-21T13:30:00.000Z",
  status: "confirmada",
  notes: null,
  reminderSentAt: null,
  createdAt: "2026-12-18T00:00:00.000Z",
  client: { id: "c1", name: "Pedro Pérez", phone: "+56912345678", email: "pedro@example.com" },
  barber: { id: "b1", name: "Ana", color: "#000" },
  service: { id: "s1", name: "Corte", durationMin: 30, price: 10000 },
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("mensajes", () => {
  it("parámetros de plantilla en orden", () => {
    expect(templateParams(appt)).toEqual(["Pedro", "Corte", "Ana", "Lunes, 21 de diciembre", "10:00"]);
  });

  it("confirmación incluye servicio, barbero y hora", () => {
    const m = buildMessage("confirmacion", appt);
    expect(m.text).toContain("Corte con Ana");
    expect(m.text).toContain("10:00");
  });
});

describe("notify", () => {
  it("sin canales configurados no llama a la red", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("WHATSAPP_PROVIDER", "");
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await notify("confirmacion", appt)).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envía plantilla a Meta con el número sin +", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("WHATSAPP_PROVIDER", "meta");
    vi.stubEnv("WHATSAPP_TOKEN", "tok");
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "123");
    vi.stubEnv("RESEND_API_KEY", "");
    const res = await notify("recordatorio", appt);
    expect(res).toEqual([{ channel: "whatsapp-meta", ok: true }]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain("/123/messages");
    const body = JSON.parse(init.body);
    expect(body.to).toBe("56912345678");
    expect(body.template.name).toBe("recordatorio_cita");
    expect(body.template.components[0].parameters).toHaveLength(5);
  });

  it("un error de envío no lanza excepción", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("bad", { status: 500 })));
    vi.stubEnv("WHATSAPP_PROVIDER", "evolution");
    vi.stubEnv("EVOLUTION_API_URL", "http://evo");
    vi.stubEnv("EVOLUTION_INSTANCE", "x");
    vi.stubEnv("RESEND_API_KEY", "");
    const res = await notify("confirmacion", appt);
    expect(res[0]).toMatchObject({ channel: "whatsapp", ok: false });
  });
});
