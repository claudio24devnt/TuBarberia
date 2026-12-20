import Link from "next/link";
import { Suspense } from "react";
import { SHOP } from "@/lib/config";
import { db } from "@/lib/data";
import { formatCLP } from "@/lib/time";

const DAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

function hoursSummary() {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const rows: { label: string; value: string }[] = [];
  for (const d of order) {
    const h = SHOP.hours[d];
    const value = h ? `${h.open} – ${h.close}` : "Cerrado";
    const last = rows.at(-1);
    if (last && last.value === value) last.label = `${last.label.split(" a ")[0]} a ${DAY_NAMES[d]}`;
    else rows.push({ label: DAY_NAMES[d], value });
  }
  return rows;
}

export default function Home() {
  return (
    <div
      className="flex min-h-dvh flex-col bg-night bg-cover bg-center text-cream"
      style={{
        backgroundImage:
          "linear-gradient(to bottom, color-mix(in srgb, var(--night) 70%, transparent), var(--night) 85%), var(--hero-image)",
      }}
    >
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
        <span className="font-display text-2xl">{SHOP.name}</span>
        <Link href="/login" className="text-sm text-cream/60 transition-colors duration-150 hover:text-cream">
          Ingresar
        </Link>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-5">
        <section className="grid gap-10 py-16 md:grid-cols-[1.2fr_1fr] md:items-end md:py-24">
          <div className="animate-enter">
            <p className="eyebrow !text-cream/50">Barbería · {SHOP.address}</p>
            <h1 className="font-display mt-4 text-6xl leading-[0.95] md:text-8xl">
              Tu corte,
              <br />
              <em className="text-brass">a tu hora.</em>
            </h1>
            <p className="mt-6 max-w-md text-lg text-cream/70">Elige servicio, barbero y horario en menos de un minuto. Te confirmamos por WhatsApp.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/reservar" className="btn btn-brass h-12 px-6 text-base">
                Reservar hora
              </Link>
              {SHOP.phone && (
                <a href={`https://wa.me/${SHOP.phone.replace(/\D/g, "")}`} className="btn h-12 border-cream/25 px-6 text-base text-cream hover:border-cream/60">
                  Escríbenos
                </a>
              )}
            </div>
          </div>
          <dl className="animate-enter space-y-2 border-t border-cream/15 pt-6 text-sm [animation-delay:80ms] md:border-l md:border-t-0 md:pl-8 md:pt-0">
            <dt className="eyebrow mb-3 !text-cream/50">Horario</dt>
            {hoursSummary().map((r) => (
              <div key={r.label} className="flex justify-between gap-6">
                <dd className="text-cream/70">{r.label}</dd>
                <dd className="tabular">{r.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border-t border-cream/15 py-16">
          <h2 className="font-display text-4xl">Servicios</h2>
          <Suspense fallback={<div className="mt-8 h-48 animate-pulse rounded-lg bg-night-2" />}>
            <Services />
          </Suspense>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-5xl border-t border-cream/15 px-5 py-6 text-xs text-cream/40">
        © {SHOP.name}
      </footer>
    </div>
  );
}

async function Services() {
  const services = await (await db()).listServices({ activeOnly: true });
  if (!services.length) return <p className="mt-6 text-cream/60">Pronto publicaremos nuestros servicios.</p>;
  return (
    <ul className="mt-8 divide-y divide-cream/10">
      {services.map((s) => (
        <li key={s.id} className="flex items-baseline gap-4 py-4">
          <span className="min-w-0 flex-1">
            <span className="text-lg">{s.name}</span>
            {s.description && <span className="block text-sm text-cream/50">{s.description}</span>}
          </span>
          <span className="tabular text-sm text-cream/50">{s.durationMin} min</span>
          <span className="tabular w-24 text-right text-lg">{formatCLP(s.price)}</span>
        </li>
      ))}
    </ul>
  );
}
