// Configuración del negocio. Editable sin tocar la base de datos.
export const SHOP = {
  name: process.env.NEXT_PUBLIC_SHOP_NAME ?? "TuBarbería",
  timezone: "America/Santiago",
  address: process.env.NEXT_PUBLIC_SHOP_ADDRESS ?? "Santiago, Chile",
  phone: process.env.NEXT_PUBLIC_SHOP_PHONE ?? "",
  /** Intervalo entre horas ofrecidas, en minutos. */
  slotStepMin: 15,
  /** Anticipación mínima para reservar online, en minutos. */
  minLeadMin: 60,
  /** Días hacia adelante que se pueden reservar. */
  bookingWindowDays: 30,
  /** Horario por día de la semana (0 = domingo). null = cerrado. */
  hours: {
    0: null,
    1: { open: "10:00", close: "20:00" },
    2: { open: "10:00", close: "20:00" },
    3: { open: "10:00", close: "20:00" },
    4: { open: "10:00", close: "20:00" },
    5: { open: "10:00", close: "20:00" },
    6: { open: "10:00", close: "18:00" },
  } as Record<number, { open: string; close: string } | null>,
  /** Horas antes de la cita en que se envía el recordatorio. */
  reminderHoursBefore: 24,
} as const;
