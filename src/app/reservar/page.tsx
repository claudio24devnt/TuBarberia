import Link from "next/link";
import { Suspense } from "react";
import { SHOP } from "@/lib/config";
import { db } from "@/lib/data";
import { bookingDays } from "@/lib/booking";
import { BookingFlow } from "./flow";

export const metadata = { title: "Reservar hora" };

export default function ReservarPage() {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-5 py-4">
          <Link href="/" className="font-display text-2xl">
            {SHOP.name}
          </Link>
          <span className="eyebrow">Reserva online</span>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-5 py-8">
        <Suspense fallback={<FlowSkeleton />}>
          <Content />
        </Suspense>
      </main>
    </div>
  );
}

function FlowSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Cargando">
      <div className="skeleton h-10 w-2/3" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="skeleton h-20" />
      ))}
    </div>
  );
}

async function Content() {
  const r = await db();
  const [services, barbers] = await Promise.all([r.listServices({ activeOnly: true }), r.listBarbers({ activeOnly: true })]);
  const days = bookingDays(new Date());
  return (
    <BookingFlow
      services={services.map(({ id, name, description, durationMin, price }) => ({ id, name, description, durationMin, price }))}
      barbers={barbers.map(({ id, name, color }) => ({ id, name, color }))}
      days={days}
    />
  );
}
