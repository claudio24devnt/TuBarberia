"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/components/forms";
import { requireAdmin } from "@/lib/auth";
import { availableSlots, bookAppointment, BookingError } from "@/lib/booking";
import { repo } from "@/lib/data";
import { notify } from "@/lib/notifications";
import { normalizePhone } from "@/lib/phone";
import { isSafeImageUrl, sanitizeTheme } from "@/lib/theme";
import { THEME_TAG } from "@/lib/theme-server";
import { APPOINTMENT_STATUSES, InsufficientStockError, SlotTakenError } from "@/lib/types";

const text = (max = 120) => z.string().trim().max(max);
const optText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);
const intField = z.coerce.number().int();
const bool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

function fail(e: unknown): ActionState {
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Datos inválidos" };
  if (e instanceof BookingError || e instanceof SlotTakenError || e instanceof InsufficientStockError) {
    return { ok: false, error: e.message };
  }
  console.error(e);
  return { ok: false, error: "No se pudo guardar. Intenta nuevamente." };
}

const done = (message: string): ActionState => {
  revalidatePath("/admin", "layout");
  return { ok: true, message };
};

// ---------- Barberos ----------
const barberSchema = z.object({
  name: text().min(2, "Ingresa el nombre"),
  phone: optText(30),
  email: optText(120),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#a6763a"),
});

export async function createBarberAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const data = barberSchema.parse(Object.fromEntries(fd));
    await repo().createBarber({ ...data, active: true });
    return done("Barbero agregado");
  } catch (e) {
    return fail(e);
  }
}

export async function updateBarberAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const id = z.string().parse(fd.get("id"));
    const data = barberSchema.extend({ active: bool }).parse(Object.fromEntries(fd));
    await repo().updateBarber(id, data);
    return done("Cambios guardados");
  } catch (e) {
    return fail(e);
  }
}

// ---------- Servicios ----------
const serviceSchema = z.object({
  name: text().min(2, "Ingresa el nombre"),
  description: optText(300),
  durationMin: intField.min(5, "Duración mínima 5 min").max(480),
  price: intField.min(0, "Precio inválido"),
});

export async function createServiceAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const data = serviceSchema.parse(Object.fromEntries(fd));
    await repo().createService({ ...data, active: true });
    return done("Servicio agregado");
  } catch (e) {
    return fail(e);
  }
}

export async function updateServiceAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const id = z.string().parse(fd.get("id"));
    const data = serviceSchema.extend({ active: bool }).parse(Object.fromEntries(fd));
    await repo().updateService(id, data);
    return done("Cambios guardados");
  } catch (e) {
    return fail(e);
  }
}

// ---------- Clientes ----------
const clientSchema = z.object({
  name: text().min(2, "Ingresa el nombre"),
  phone: z.string().transform((v, ctx) => {
    const p = normalizePhone(v);
    if (!p) ctx.addIssue({ code: "custom", message: "Teléfono inválido" });
    return p ?? "";
  }),
  email: optText(120),
  notes: optText(500),
});

export async function createClientAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const data = clientSchema.parse(Object.fromEntries(fd));
    if (await repo().findClientByPhone(data.phone)) return { ok: false, error: "Ya existe un cliente con ese teléfono" };
    await repo().createClient(data);
    return done("Cliente agregado");
  } catch (e) {
    return fail(e);
  }
}

export async function updateClientAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const id = z.string().parse(fd.get("id"));
    const data = clientSchema.parse(Object.fromEntries(fd));
    await repo().updateClient(id, data);
    return done("Cambios guardados");
  } catch (e) {
    return fail(e);
  }
}

// ---------- Citas ----------
export async function adminSlotsAction(serviceId: string, barberId: string, day: string): Promise<string[]> {
  await requireAdmin();
  try {
    return await availableSlots(repo(), { serviceId, barberId, day, minLeadMin: 0 });
  } catch {
    return [];
  }
}

export async function createAppointmentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const data = z
      .object({
        serviceId: z.string().min(1, "Elige un servicio"),
        barberId: z.string().min(1, "Elige un barbero"),
        day: z.string(),
        time: z.string().min(1, "Elige una hora"),
        name: z.string(),
        phone: z.string(),
        email: z.string().optional(),
        notes: z.string().optional(),
      })
      .parse(Object.fromEntries(fd));
    const appt = await bookAppointment(repo(), data, { minLeadMin: 0 });
    if (fd.get("notify") === "on") await notify("confirmacion", appt);
    return done("Cita agendada");
  } catch (e) {
    return fail(e);
  }
}

export async function setAppointmentStatusAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = z.string().parse(fd.get("id"));
  const status = z.enum(APPOINTMENT_STATUSES).parse(fd.get("status"));
  await repo().updateAppointmentStatus(id, status);
  if (status === "cancelada" && fd.get("notify") === "on") {
    const appt = await repo().getAppointment(id);
    if (appt) await notify("cancelacion", appt);
  }
  revalidatePath("/admin", "layout");
}

// ---------- Inventario ----------
const productSchema = z.object({
  name: text().min(2, "Ingresa el nombre"),
  sku: optText(40),
  category: optText(40),
  price: intField.min(0),
  cost: intField.min(0),
  minStock: intField.min(0),
});

export async function createProductAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const data = productSchema.extend({ stock: intField.min(0) }).parse(Object.fromEntries(fd));
    const { stock, ...rest } = data;
    const p = await repo().createProduct({ ...rest, stock: 0, active: true });
    if (stock > 0) await repo().adjustStock(p.id, stock, "Stock inicial");
    return done("Producto agregado");
  } catch (e) {
    return fail(e);
  }
}

export async function adjustStockAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const data = z
      .object({
        productId: z.string(),
        direction: z.enum(["in", "out"]),
        qty: intField.min(1, "Cantidad mínima 1"),
        reason: text(80).min(1),
      })
      .parse(Object.fromEntries(fd));
    await repo().adjustStock(data.productId, data.direction === "in" ? data.qty : -data.qty, data.reason);
    return done("Stock actualizado");
  } catch (e) {
    return fail(e);
  }
}

// ---------- Apariencia ----------
export async function saveThemeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const data = z
      .object({
        background: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color de fondo inválido"),
        accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color de acento inválido"),
        heroImageUrl: z
          .string()
          .trim()
          .refine((v) => v === "" || isSafeImageUrl(v), "La imagen debe ser una URL https")
          .transform((v) => v || null),
      })
      .parse(Object.fromEntries(fd));
    await repo().saveTheme(sanitizeTheme(data));
    updateTag(THEME_TAG);
    return { ok: true, message: "Apariencia guardada" };
  } catch (e) {
    return fail(e);
  }
}
