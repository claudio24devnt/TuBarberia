import { expect, test } from "@playwright/test";

test.describe("panel", () => {
  test.skip(({ isMobile }) => isMobile, "El panel se prueba en escritorio");

  test("la agenda muestra barberos y el detalle de una cita", async ({ page }) => {
    await page.goto("/admin?day=" + new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
    await expect(page.getByText("Matías Rojas").first()).toBeVisible();
    await page.getByRole("link", { name: "Agenda" }).click();
    await expect(page.getByText("Modo demo")).toBeVisible();
  });

  test("agrega un barbero", async ({ page }) => {
    await page.goto("/admin/barberos");
    const form = page.locator("form", { has: page.getByRole("button", { name: "Agregar" }) });
    await form.getByLabel("Nombre").fill("Barbero E2E");
    await form.getByRole("button", { name: "Agregar" }).click();
    await expect(page.getByText("Barbero agregado")).toBeVisible();
    await expect(page.getByText("Barbero E2E")).toBeVisible();
  });

  test("registra una salida de stock", async ({ page }) => {
    await page.goto("/admin/inventario");
    const item = page.locator("li", { hasText: "Pomada mate" });
    await item.locator("summary").click();
    await item.getByText("Salida").click();
    await item.getByLabel("Cantidad").fill("2");
    await item.getByRole("button", { name: "Registrar" }).click();
    await expect(item.getByText("Stock actualizado")).toBeVisible();
    await expect(page.getByRole("cell", { name: "-2" }).first()).toBeVisible();
  });

  test("sugiere clientes para reactivar", async ({ page }) => {
    await page.goto("/admin/reactivar");
    await expect(page.getByText("Ignacio Torres")).toBeVisible();
    const link = page.locator("li", { hasText: "Ignacio Torres" }).getByRole("link", { name: /Invitar por WhatsApp/ });
    await expect(link).toHaveAttribute("href", /wa\.me\/56977777777\?text=/);
  });
});

test.describe("APIs", () => {
  test("el cron exige el secreto", async ({ request }) => {
    expect((await request.get("/api/cron/recordatorios")).status()).toBe(401);
    const ok = await request.get("/api/cron/recordatorios", { headers: { authorization: "Bearer e2e-secret" } });
    expect(ok.status()).toBe(200);
    expect(await ok.json()).toHaveProperty("checked");
  });

  test("el bot consulta catálogo y disponibilidad", async ({ request }) => {
    expect((await request.get("/api/bot/catalogo")).status()).toBe(401);
    const headers = { "x-api-key": "e2e-bot-key" };
    const cat = await (await request.get("/api/bot/catalogo", { headers })).json();
    expect(cat.services.length).toBeGreaterThan(0);
    const day = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const res = await request.get(`/api/bot/disponibilidad?serviceId=${cat.services[0].id}&barberId=any&day=${day}`, { headers });
    expect(res.status()).toBe(200);
    expect(Array.isArray((await res.json()).slots)).toBe(true);
  });
});

test.describe("apariencia", () => {
  test.skip(({ isMobile }) => isMobile, "Se prueba en escritorio");

  test("cambia el fondo de la portada y se restablece", async ({ page }) => {
    await page.goto("/admin/apariencia");
    await page.getByRole("button", { name: "Hueso" }).click();
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Apariencia guardada")).toBeVisible();
    await page.goto("/");
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--night").trim()))
      .toBe("#efe9df");

    await page.goto("/admin/apariencia");
    await page.getByRole("button", { name: "Restablecer" }).click();
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Apariencia guardada")).toBeVisible();
  });
});
