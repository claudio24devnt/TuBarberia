import { expect, test } from "@playwright/test";

// Corre en modo demo (sin Supabase): datos de ejemplo en memoria.

test("la portada muestra servicios y lleva a reservar", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /tu corte/i })).toBeVisible();
  await expect(page.getByText("Corte clásico")).toBeVisible();
  await page.getByRole("link", { name: "Reservar hora" }).click();
  await expect(page).toHaveURL(/\/reservar$/);
});

test("un cliente reserva una hora de punta a punta", async ({ page }, info) => {
  await page.goto("/reservar");
  await page.getByRole("button", { name: /Fade/ }).click();
  await page.getByRole("button", { name: /Cualquiera/ }).click();
  await expect(page.getByRole("heading", { name: "¿Cuándo?" })).toBeVisible();

  // Pasa al día siguiente abierto para no depender de la hora actual.
  const days = page.locator("button[aria-pressed]:not(:disabled)").filter({ hasText: /\d/ });
  const firstSlot = page.getByRole("button", { name: /^\d{2}:\d{2}$/ }).first();
  await days.nth(1).click();
  await expect(firstSlot).toBeVisible();
  // Cada proyecto toma una hora distinta para no chocar entre sí.
  const slot = page.getByRole("button", { name: /^\d{2}:\d{2}$/ }).nth(info.project.name === "mobile" ? 8 : 4);
  const time = await slot.innerText();
  await slot.click();
  await page.getByRole("button", { name: "Continuar" }).click();

  await page.getByLabel("Nombre").fill("Cliente Prueba");
  await page.getByLabel("WhatsApp").fill("9 8765 4321");
  await page.getByRole("button", { name: /Confirmar reserva/ }).click();

  await expect(page.getByRole("heading", { name: /¡Listo, Cliente!/ })).toBeVisible();
  await expect(page.getByText(`a las ${time}`)).toBeVisible();
});

test("valida el teléfono", async ({ page }) => {
  await page.goto("/reservar");
  await page.getByRole("button", { name: /Barba/ }).first().click();
  await page.getByRole("button", { name: /Cualquiera/ }).click();
  const days = page.locator("button[aria-pressed]:not(:disabled)").filter({ hasText: /\d/ });
  await days.nth(2).click();
  await page.getByRole("button", { name: /^\d{2}:\d{2}$/ }).last().click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Nombre").fill("Otro Cliente");
  await page.getByLabel("WhatsApp").fill("123");
  await page.getByRole("button", { name: /Confirmar reserva/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Teléfono" })).toHaveText("Teléfono inválido");
});
