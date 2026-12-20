import "server-only";
import { createClient, type PostgrestError } from "@supabase/supabase-js";
import {
  InsufficientStockError,
  SlotTakenError,
  type Appointment,
  type AppointmentView,
  type Barber,
  type Client,
  type Product,
  type Repo,
  type Service,
} from "../types";
import { sanitizeTheme } from "../theme";

// Repositorio sobre Supabase con la clave secreta (solo servidor; RLS sin políticas bloquea al resto).

type Row = Record<string, unknown>;

function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function check(error: PostgrestError | null) {
  if (!error) return;
  if (error.code === "23P01") throw new SlotTakenError();
  if (error.code === "23514" && error.message.includes("stock")) throw new InsufficientStockError();
  throw new Error(error.message);
}

const toBarber = (r: Row): Barber => ({
  id: r.id as string,
  name: r.name as string,
  phone: (r.phone as string) ?? null,
  email: (r.email as string) ?? null,
  color: r.color as string,
  active: r.active as boolean,
});

const toService = (r: Row): Service => ({
  id: r.id as string,
  name: r.name as string,
  description: (r.description as string) ?? null,
  durationMin: r.duration_min as number,
  price: r.price as number,
  active: r.active as boolean,
});

const toClient = (r: Row): Client => ({
  id: r.id as string,
  name: r.name as string,
  phone: r.phone as string,
  email: (r.email as string) ?? null,
  notes: (r.notes as string) ?? null,
  createdAt: r.created_at as string,
});

const toAppointment = (r: Row): Appointment => ({
  id: r.id as string,
  clientId: r.client_id as string,
  barberId: r.barber_id as string,
  serviceId: r.service_id as string,
  startsAt: r.starts_at as string,
  endsAt: r.ends_at as string,
  status: r.status as Appointment["status"],
  notes: (r.notes as string) ?? null,
  reminderSentAt: (r.reminder_sent_at as string) ?? null,
  createdAt: r.created_at as string,
});

const APPT_SELECT =
  "*, client:clients(id,name,phone,email), barber:barbers(id,name,color), service:services(id,name,duration_min,price)";

const toView = (r: Row): AppointmentView => {
  const s = r.service as Row;
  return {
    ...toAppointment(r),
    client: r.client as AppointmentView["client"],
    barber: r.barber as AppointmentView["barber"],
    service: { id: s.id as string, name: s.name as string, durationMin: s.duration_min as number, price: s.price as number },
  };
};

const toProduct = (r: Row): Product => ({
  id: r.id as string,
  name: r.name as string,
  sku: (r.sku as string) ?? null,
  category: (r.category as string) ?? null,
  price: r.price as number,
  cost: r.cost as number,
  stock: r.stock as number,
  minStock: r.min_stock as number,
  active: r.active as boolean,
});

function snake(patch: Record<string, unknown>): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    out[k.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase())] = v;
  }
  return out;
}

export const supabaseRepo: Repo = {
  async listBarbers(opts) {
    let q = db().from("barbers").select("*").order("name");
    if (opts?.activeOnly) q = q.eq("active", true);
    const { data, error } = await q;
    check(error);
    return (data ?? []).map(toBarber);
  },
  async createBarber(input) {
    const { data, error } = await db().from("barbers").insert(snake(input)).select().single();
    check(error);
    return toBarber(data!);
  },
  async updateBarber(id, patch) {
    const { error } = await db().from("barbers").update(snake(patch)).eq("id", id);
    check(error);
  },

  async listServices(opts) {
    let q = db().from("services").select("*").order("price");
    if (opts?.activeOnly) q = q.eq("active", true);
    const { data, error } = await q;
    check(error);
    return (data ?? []).map(toService);
  },
  async createService(input) {
    const { data, error } = await db().from("services").insert(snake(input)).select().single();
    check(error);
    return toService(data!);
  },
  async updateService(id, patch) {
    const { error } = await db().from("services").update(snake(patch)).eq("id", id);
    check(error);
  },

  async listClients(search) {
    let q = db().from("clients").select("*").order("name").limit(500);
    const term = search?.trim().replace(/[%,()]/g, "");
    if (term) q = q.or(`name.ilike.%${term}%,phone.ilike.%${term}%`);
    const { data, error } = await q;
    check(error);
    const clients = (data ?? []).map(toClient);
    if (!clients.length) return [];
    const { data: done, error: e2 } = await db()
      .from("appointments")
      .select("client_id")
      .eq("status", "completada")
      .in("client_id", clients.map((c) => c.id));
    check(e2);
    const visits = new Map<string, number>();
    for (const r of done ?? []) visits.set(r.client_id, (visits.get(r.client_id) ?? 0) + 1);
    return clients.map((c) => ({ ...c, visits: visits.get(c.id) ?? 0 }));
  },
  async findClientByPhone(phone) {
    const { data, error } = await db().from("clients").select("*").eq("phone", phone).maybeSingle();
    check(error);
    return data ? toClient(data) : null;
  },
  async createClient(input) {
    const { data, error } = await db().from("clients").insert(snake(input)).select().single();
    check(error);
    return toClient(data!);
  },
  async updateClient(id, patch) {
    const { error } = await db().from("clients").update(snake(patch)).eq("id", id);
    check(error);
  },

  async listAppointments(q) {
    let query = db()
      .from("appointments")
      .select(APPT_SELECT)
      .lt("starts_at", q.to.toISOString())
      .gt("ends_at", q.from.toISOString())
      .order("starts_at");
    if (q.barberId) query = query.eq("barber_id", q.barberId);
    if (!q.includeCancelled) query = query.neq("status", "cancelada");
    const { data, error } = await query;
    check(error);
    return (data ?? []).map(toView);
  },
  async getAppointment(id) {
    const { data, error } = await db().from("appointments").select(APPT_SELECT).eq("id", id).maybeSingle();
    check(error);
    return data ? toView(data) : null;
  },
  async createAppointment(input) {
    const { data, error } = await db().from("appointments").insert(snake(input)).select().single();
    check(error);
    return toAppointment(data!);
  },
  async updateAppointmentStatus(id, status) {
    const { error } = await db().from("appointments").update({ status }).eq("id", id);
    check(error);
  },
  async markReminderSent(id, at) {
    const { error } = await db().from("appointments").update({ reminder_sent_at: at.toISOString() }).eq("id", id);
    check(error);
  },

  async listProducts() {
    const { data, error } = await db().from("products").select("*").order("name");
    check(error);
    return (data ?? []).map(toProduct);
  },
  async createProduct(input) {
    const { data, error } = await db().from("products").insert(snake(input)).select().single();
    check(error);
    return toProduct(data!);
  },
  async updateProduct(id, patch) {
    const { error } = await db().from("products").update(snake(patch)).eq("id", id);
    check(error);
  },
  async adjustStock(productId, qty, reason) {
    const { error } = await db().rpc("adjust_stock", { p_product_id: productId, p_qty: qty, p_reason: reason });
    check(error);
  },
  async listStockMovements(limit = 20) {
    const { data, error } = await db()
      .from("stock_movements")
      .select("*, product:products(name)")
      .order("created_at", { ascending: false })
      .limit(limit);
    check(error);
    return (data ?? []).map((r) => ({
      id: r.id,
      productId: r.product_id,
      productName: (r.product as { name: string } | null)?.name,
      qty: r.qty,
      reason: r.reason,
      createdAt: r.created_at,
    }));
  },

  async getTheme() {
    const { data, error } = await db().from("settings").select("theme").eq("id", 1).maybeSingle();
    check(error);
    return sanitizeTheme(data?.theme);
  },
  async saveTheme(theme) {
    const { error } = await db().from("settings").upsert({ id: 1, theme, updated_at: new Date().toISOString() });
    check(error);
  },
};
