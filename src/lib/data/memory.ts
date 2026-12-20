import { overlaps } from "../availability";
import { DEFAULT_THEME, type ShopTheme } from "../theme";
import { addDays, todayInTz, zonedToUtc } from "../time";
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
  type StockMovement,
} from "../types";

// Repositorio en memoria para el modo demo (sin Supabase) y las pruebas.
// Los datos viven mientras el proceso esté arriba.

type Store = {
  barbers: Barber[];
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
  products: Product[];
  movements: StockMovement[];
  theme?: ShopTheme;
};

const id = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();

function seed(): Store {
  const barbers: Barber[] = [
    { id: id(), name: "Matías Rojas", phone: "+56911111111", email: null, color: "#c08a3e", active: true },
    { id: id(), name: "Diego Fuentes", phone: "+56922222222", email: null, color: "#5b7c6f", active: true },
    { id: id(), name: "Tomás Paredes", phone: "+56933333333", email: null, color: "#8a5a6b", active: true },
  ];
  const services: Service[] = [
    { id: id(), name: "Corte clásico", description: "Tijera y máquina, lavado incluido.", durationMin: 30, price: 12000, active: true },
    { id: id(), name: "Fade", description: "Degradado a navaja con terminación.", durationMin: 45, price: 15000, active: true },
    { id: id(), name: "Barba", description: "Perfilado, toalla caliente y aceite.", durationMin: 30, price: 9000, active: true },
    { id: id(), name: "Corte + barba", description: "El combo completo.", durationMin: 60, price: 19000, active: true },
    { id: id(), name: "Diseño / líneas", description: "Detalles a navaja.", durationMin: 15, price: 4000, active: true },
  ];
  const clients: Client[] = [
    { id: id(), name: "Benjamín Soto", phone: "+56944444444", email: "benja@example.com", notes: null, createdAt: nowIso() },
    { id: id(), name: "Vicente Muñoz", phone: "+56955555555", email: null, notes: "Prefiere tijera arriba", createdAt: nowIso() },
    { id: id(), name: "Joaquín Díaz", phone: "+56966666666", email: null, notes: null, createdAt: nowIso() },
    { id: id(), name: "Ignacio Torres", phone: "+56977777777", email: null, notes: null, createdAt: nowIso() },
    { id: id(), name: "Felipe Rivas", phone: "+56988888888", email: null, notes: null, createdAt: nowIso() },
    { id: id(), name: "Sebastián Lagos", phone: "+56999999999", email: null, notes: null, createdAt: nowIso() },
  ];
  const today = todayInTz();
  const mk = (day: string, time: string, b: number, s: number, c: number, status: Appointment["status"] = "confirmada"): Appointment => {
    const start = zonedToUtc(day, time);
    return {
      id: id(),
      clientId: clients[c].id,
      barberId: barbers[b].id,
      serviceId: services[s].id,
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + services[s].durationMin * 60_000).toISOString(),
      status,
      notes: null,
      reminderSentAt: null,
      createdAt: nowIso(),
    };
  };
  // Historial completado para el análisis de reactivación.
  const past = (daysAgo: number[], b: number, s: number, c: number) =>
    daysAgo.map((n) => mk(addDays(today, -n), "12:00", b, s, c, "completada"));
  const tomorrow = addDays(today, 1);
  const appointments = [
    mk(today, "11:00", 0, 0, 0),
    mk(today, "12:30", 1, 3, 1),
    mk(today, "16:00", 2, 1, 2),
    mk(tomorrow, "10:30", 0, 2, 1),
    ...past([91, 70, 49, 28], 1, 1, 3), // cada 21 días, atrasado
    ...past([85, 55, 25], 0, 3, 4), // cada 30 días, le toca pronto
    ...past([80], 2, 0, 5), // una visita hace tiempo, inactivo
    ...past([60, 32], 0, 0, 0),
  ];
  const products: Product[] = [
    { id: id(), name: "Pomada mate", sku: "POM-001", category: "Venta", price: 9900, cost: 4500, stock: 14, minStock: 5, active: true },
    { id: id(), name: "Aceite para barba", sku: "ACE-001", category: "Venta", price: 8500, cost: 3800, stock: 3, minStock: 4, active: true },
    { id: id(), name: "Hojas de afeitar (100)", sku: "INS-010", category: "Insumo", price: 0, cost: 6000, stock: 6, minStock: 2, active: true },
  ];
  return { barbers, services, clients, appointments, products, movements: [] };
}

const g = globalThis as unknown as { __tubarberiaStore?: Store };

export function resetMemoryStore(empty = false) {
  g.__tubarberiaStore = empty
    ? { barbers: [], services: [], clients: [], appointments: [], products: [], movements: [] }
    : seed();
}

function store(): Store {
  if (!g.__tubarberiaStore) resetMemoryStore();
  return g.__tubarberiaStore!;
}

function patchById<T extends { id: string }>(list: T[], rowId: string, patch: object) {
  const row = list.find((x) => x.id === rowId);
  if (row) Object.assign(row, patch);
}

function view(a: Appointment): AppointmentView {
  const s = store();
  const client = s.clients.find((x) => x.id === a.clientId)!;
  const barber = s.barbers.find((x) => x.id === a.barberId)!;
  const service = s.services.find((x) => x.id === a.serviceId)!;
  return {
    ...a,
    client: { id: client.id, name: client.name, phone: client.phone, email: client.email },
    barber: { id: barber.id, name: barber.name, color: barber.color },
    service: { id: service.id, name: service.name, durationMin: service.durationMin, price: service.price },
  };
}

export const memoryRepo: Repo = {
  async listBarbers(opts) {
    return store().barbers.filter((b) => !opts?.activeOnly || b.active).map((b) => ({ ...b }));
  },
  async createBarber(input) {
    const b = { id: id(), ...input };
    store().barbers.push(b);
    return { ...b };
  },
  async updateBarber(rowId, patch) {
    patchById(store().barbers, rowId, patch);
  },

  async listServices(opts) {
    return store().services.filter((x) => !opts?.activeOnly || x.active).map((x) => ({ ...x }));
  },
  async createService(input) {
    const x = { id: id(), ...input };
    store().services.push(x);
    return { ...x };
  },
  async updateService(rowId, patch) {
    patchById(store().services, rowId, patch);
  },

  async listClients(search) {
    const s = store();
    const q = search?.trim().toLowerCase();
    return s.clients
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q))
      .map((c) => ({
        ...c,
        visits: s.appointments.filter((a) => a.clientId === c.id && a.status === "completada").length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
  },
  async findClientByPhone(phone) {
    const c = store().clients.find((x) => x.phone === phone);
    return c ? { ...c } : null;
  },
  async createClient(input) {
    const c = { id: id(), createdAt: nowIso(), ...input };
    store().clients.push(c);
    return { ...c };
  },
  async updateClient(rowId, patch) {
    patchById(store().clients, rowId, patch);
  },

  async listAppointments(q) {
    return store()
      .appointments.filter(
        (a) =>
          new Date(a.startsAt) < q.to &&
          new Date(a.endsAt) > q.from &&
          (!q.barberId || a.barberId === q.barberId) &&
          (q.includeCancelled || a.status !== "cancelada"),
      )
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .map(view);
  },
  async getAppointment(rowId) {
    const a = store().appointments.find((x) => x.id === rowId);
    return a ? view(a) : null;
  },
  async createAppointment(input) {
    const s = store();
    const slot = { start: new Date(input.startsAt), end: new Date(input.endsAt) };
    const clash = s.appointments.some(
      (a) =>
        a.barberId === input.barberId &&
        a.status !== "cancelada" &&
        overlaps(slot, { start: new Date(a.startsAt), end: new Date(a.endsAt) }),
    );
    if (clash) throw new SlotTakenError();
    const a: Appointment = { id: id(), status: "confirmada", reminderSentAt: null, createdAt: nowIso(), ...input };
    s.appointments.push(a);
    return { ...a };
  },
  async updateAppointmentStatus(rowId, status) {
    patchById(store().appointments, rowId, { status });
  },
  async markReminderSent(rowId, at) {
    patchById(store().appointments, rowId, { reminderSentAt: at.toISOString() });
  },

  async listProducts() {
    return store()
      .products.map((p) => ({ ...p }))
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
  },
  async createProduct(input) {
    const p = { id: id(), ...input };
    store().products.push(p);
    return { ...p };
  },
  async updateProduct(rowId, patch) {
    patchById(store().products, rowId, patch);
  },
  async adjustStock(productId, qty, reason) {
    const s = store();
    const p = s.products.find((x) => x.id === productId);
    if (!p) throw new Error("Producto no encontrado");
    if (p.stock + qty < 0) throw new InsufficientStockError();
    p.stock += qty;
    s.movements.unshift({ id: id(), productId, productName: p.name, qty, reason, createdAt: nowIso() });
  },
  async listStockMovements(limit = 20) {
    return store().movements.slice(0, limit).map((m) => ({ ...m }));
  },

  async getTheme() {
    return { ...(store().theme ?? DEFAULT_THEME) };
  },
  async saveTheme(theme) {
    store().theme = { ...theme };
  },
};
