import type { ShopTheme } from "./theme";

export type Barber = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  color: string;
  active: boolean;
};

export type Service = {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  price: number;
  active: boolean;
};

export type Client = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  notes: string | null;
  createdAt: string;
};

export const APPOINTMENT_STATUSES = ["confirmada", "completada", "cancelada", "no_asistio"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export type Appointment = {
  id: string;
  clientId: string;
  barberId: string;
  serviceId: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  notes: string | null;
  reminderSentAt: string | null;
  createdAt: string;
};

export type AppointmentView = Appointment & {
  client: Pick<Client, "id" | "name" | "phone" | "email">;
  barber: Pick<Barber, "id" | "name" | "color">;
  service: Pick<Service, "id" | "name" | "durationMin" | "price">;
};

export type Product = {
  id: string;
  name: string;
  sku: string | null;
  category: string | null;
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  active: boolean;
};

export type StockMovement = {
  id: string;
  productId: string;
  productName?: string;
  qty: number;
  reason: string;
  createdAt: string;
};

export type NewBarber = Omit<Barber, "id">;
export type NewService = Omit<Service, "id">;
export type NewClient = Omit<Client, "id" | "createdAt">;
export type NewProduct = Omit<Product, "id">;
export type NewAppointment = Pick<Appointment, "clientId" | "barberId" | "serviceId" | "startsAt" | "endsAt" | "notes">;

export interface Repo {
  listBarbers(opts?: { activeOnly?: boolean }): Promise<Barber[]>;
  createBarber(input: NewBarber): Promise<Barber>;
  updateBarber(id: string, patch: Partial<NewBarber>): Promise<void>;

  listServices(opts?: { activeOnly?: boolean }): Promise<Service[]>;
  createService(input: NewService): Promise<Service>;
  updateService(id: string, patch: Partial<NewService>): Promise<void>;

  listClients(search?: string): Promise<(Client & { visits: number })[]>;
  findClientByPhone(phone: string): Promise<Client | null>;
  createClient(input: NewClient): Promise<Client>;
  updateClient(id: string, patch: Partial<NewClient>): Promise<void>;

  listAppointments(q: { from: Date; to: Date; barberId?: string; includeCancelled?: boolean }): Promise<AppointmentView[]>;
  getAppointment(id: string): Promise<AppointmentView | null>;
  /** Debe fallar con SlotTakenError si el barbero ya tiene una cita que se cruza. */
  createAppointment(input: NewAppointment): Promise<Appointment>;
  updateAppointmentStatus(id: string, status: AppointmentStatus): Promise<void>;
  markReminderSent(id: string, at: Date): Promise<void>;

  listProducts(): Promise<Product[]>;
  createProduct(input: NewProduct): Promise<Product>;
  updateProduct(id: string, patch: Partial<Omit<NewProduct, "stock">>): Promise<void>;
  adjustStock(productId: string, qty: number, reason: string): Promise<void>;
  listStockMovements(limit?: number): Promise<StockMovement[]>;

  getTheme(): Promise<ShopTheme>;
  saveTheme(theme: ShopTheme): Promise<void>;
}

export class SlotTakenError extends Error {
  constructor() {
    super("El horario ya no está disponible");
  }
}

export class InsufficientStockError extends Error {
  constructor() {
    super("No hay stock suficiente");
  }
}
