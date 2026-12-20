import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/page-header";
import { SHOP } from "@/lib/config";
import { db } from "@/lib/data";
import {
  addDays,
  formatCLP,
  formatDayLong,
  formatTime,
  isValidDay,
  minutesToTime,
  timeToMinutes,
  todayInTz,
  toZoned,
  weekdayOf,
  zonedToUtc,
} from "@/lib/time";
import type { AppointmentView } from "@/lib/types";
import { setAppointmentStatusAction } from "./actions";

export const metadata = { title: "Agenda" };

const PX_PER_MIN = 1.6;

export default function AgendaPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<ListSkeleton rows={8} />}>
      <Agenda searchParams={searchParams} />
    </Suspense>
  );
}

const STATUS_LABEL: Record<AppointmentView["status"], { label: string; cls: string }> = {
  confirmada: { label: "Confirmada", cls: "badge-brass" },
  completada: { label: "Completada", cls: "badge-ok" },
  cancelada: { label: "Cancelada", cls: "badge-danger" },
  no_asistio: { label: "No asistió", cls: "badge-warn" },
};

async function Agenda({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const sp = await searchParams;
  const r = await db();
  const now = new Date();
  const today = todayInTz(now);
  const day = typeof sp.day === "string" && isValidDay(sp.day) ? sp.day : today;
  const selectedId = typeof sp.cita === "string" ? sp.cita : null;

  const [barbers, appts] = await Promise.all([
    r.listBarbers(),
    r.listAppointments({ from: zonedToUtc(day, "00:00"), to: zonedToUtc(addDays(day, 1), "00:00"), includeCancelled: true }),
  ]);
  const active = appts.filter((a) => a.status !== "cancelada");
  const columns = barbers.filter((b) => b.active || appts.some((a) => a.barberId === b.id));
  const hours = SHOP.hours[weekdayOf(day)];
  const startTimes = active.map((a) => timeToMinutes(formatTime(a.startsAt)));
  const endTimes = active.map((a) => timeToMinutes(formatTime(a.endsAt)));
  const open = Math.min(hours ? timeToMinutes(hours.open) : 600, ...startTimes);
  const close = Math.max(hours ? timeToMinutes(hours.close) : 1200, ...endTimes);
  const gridHeight = (close - open) * PX_PER_MIN;
  const nowMin = day === today ? timeToMinutes(toZoned(now).time) : null;
  const revenue = appts.filter((a) => a.status === "completada").reduce((s, a) => s + a.service.price, 0);
  const expected = active.reduce((s, a) => s + a.service.price, 0);
  const selected = selectedId ? appts.find((a) => a.id === selectedId) : null;
  const q = (d: string) => `/admin?day=${d}`;

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{day === today ? "Hoy" : "Agenda"}</p>
          <h1 className="font-display text-4xl leading-none">{formatDayLong(day)}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link className="btn btn-outline btn-sm" href={q(addDays(day, -1))} aria-label="Día anterior">
            ←
          </Link>
          {day !== today && (
            <Link className="btn btn-outline btn-sm" href="/admin">
              Hoy
            </Link>
          )}
          <Link className="btn btn-outline btn-sm" href={q(addDays(day, 1))} aria-label="Día siguiente">
            →
          </Link>
          <Link className="btn btn-primary btn-sm" href={`/admin/citas/nueva?day=${day}`}>
            Nueva cita
          </Link>
        </div>
      </header>

      <dl className="mb-6 grid grid-cols-3 gap-3">
        {[
          ["Citas", String(active.length)],
          ["Esperado", formatCLP(expected)],
          ["Cobrado", formatCLP(revenue)],
        ].map(([k, v]) => (
          <div key={k} className="card px-4 py-3">
            <dt className="eyebrow">{k}</dt>
            <dd className="tabular mt-1 text-xl font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      {!hours && <p className="mb-4 text-sm text-muted">El local está cerrado este día.</p>}

      <div className="flex flex-col gap-6 xl:flex-row">
        <div className="card min-w-0 flex-1 overflow-x-auto">
          <div className="flex min-w-fit">
            <div className="sticky left-0 z-10 w-14 shrink-0 border-r border-line bg-surface pt-10">
              <div className="relative" style={{ height: gridHeight }}>
                {Array.from({ length: Math.floor((close - open) / 60) + 1 }, (_, i) => open + i * 60)
                  .filter((m) => m <= close)
                  .map((m) => (
                    <span
                      key={m}
                      className="tabular absolute right-2 -translate-y-1/2 text-[11px] text-muted"
                      style={{ top: (m - open) * PX_PER_MIN }}
                    >
                      {minutesToTime(m)}
                    </span>
                  ))}
              </div>
            </div>
            {columns.length === 0 && (
              <p className="p-6 text-sm text-muted">
                Agrega barberos en <Link href="/admin/barberos" className="underline">Barberos</Link> para ver la agenda.
              </p>
            )}
            {columns.map((b) => (
              <div key={b.id} className="min-w-44 flex-1 border-r border-line last:border-r-0">
                <div className="flex h-10 items-center gap-2 border-b border-line px-3 text-sm font-medium">
                  <span className="size-2.5 rounded-full" style={{ background: b.color }} aria-hidden />
                  <span className="truncate">{b.name}</span>
                </div>
                <div
                  className="relative"
                  style={{
                    height: gridHeight,
                    backgroundImage: `repeating-linear-gradient(to bottom, var(--line) 0 1px, transparent 1px ${30 * PX_PER_MIN}px)`,
                  }}
                >
                  {nowMin !== null && nowMin >= open && nowMin <= close && (
                    <div className="pointer-events-none absolute inset-x-0 z-10 h-px bg-danger" style={{ top: (nowMin - open) * PX_PER_MIN }} />
                  )}
                  {active
                    .filter((a) => a.barberId === b.id)
                    .map((a) => {
                      const s = timeToMinutes(formatTime(a.startsAt));
                      const e = timeToMinutes(formatTime(a.endsAt));
                      const isSel = a.id === selectedId;
                      return (
                        <Link
                          key={a.id}
                          href={`${q(day)}&cita=${a.id}`}
                          scroll={false}
                          className={`absolute inset-x-1 overflow-hidden rounded-md border px-2 py-1 text-xs transition-shadow duration-150 hover:shadow-md ${
                            a.status === "completada" ? "opacity-60" : ""
                          } ${isSel ? "ring-2 ring-ink" : ""}`}
                          style={{
                            top: (s - open) * PX_PER_MIN + 1,
                            height: Math.max((e - s) * PX_PER_MIN - 2, 22),
                            background: `color-mix(in srgb, ${b.color} 14%, var(--surface))`,
                            borderColor: `color-mix(in srgb, ${b.color} 45%, transparent)`,
                          }}
                        >
                          <span className="tabular font-medium">{formatTime(a.startsAt)}</span>{" "}
                          <span className="font-medium">{a.client.name}</span>
                          <span className="block truncate text-muted">{a.service.name}</span>
                        </Link>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <aside className="xl:w-80 xl:shrink-0">
          {selected ? (
            <div key={selected.id} className="card animate-enter p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="eyebrow">
                    {formatTime(selected.startsAt)} – {formatTime(selected.endsAt)}
                  </p>
                  <h2 className="font-display mt-1 text-2xl">{selected.client.name}</h2>
                </div>
                <span className={`badge ${STATUS_LABEL[selected.status].cls}`}>{STATUS_LABEL[selected.status].label}</span>
              </div>
              <dl className="mt-4 space-y-2 text-sm">
                <Row k="Servicio" v={`${selected.service.name} · ${formatCLP(selected.service.price)}`} />
                <Row k="Barbero" v={selected.barber.name} />
                <Row k="Teléfono" v={<a className="underline-offset-4 hover:underline" href={`https://wa.me/${selected.client.phone.replace(/\D/g, "")}`}>{selected.client.phone}</a>} />
                {selected.client.email && <Row k="Correo" v={selected.client.email} />}
                {selected.notes && <Row k="Notas" v={selected.notes} />}
                <Row k="Recordatorio" v={selected.reminderSentAt ? "Enviado" : "Pendiente"} />
              </dl>
              {selected.status === "confirmada" && (
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <StatusButton id={selected.id} status="completada" label="Completada" cls="btn btn-primary btn-sm" />
                  <StatusButton id={selected.id} status="no_asistio" label="No asistió" cls="btn btn-outline btn-sm" />
                  <form action={setAppointmentStatusAction} className="col-span-2 flex items-center justify-between gap-2 border-t border-line pt-3">
                    <input type="hidden" name="id" value={selected.id} />
                    <input type="hidden" name="status" value="cancelada" />
                    <label className="flex items-center gap-2 text-xs text-muted">
                      <input type="checkbox" name="notify" defaultChecked className="accent-brass" /> Avisar al cliente
                    </label>
                    <button className="btn btn-danger btn-sm">Cancelar cita</button>
                  </form>
                </div>
              )}
              {selected.status !== "confirmada" && (
                <div className="mt-5">
                  <StatusButton id={selected.id} status="confirmada" label="Volver a confirmada" cls="btn btn-outline btn-sm w-full" />
                </div>
              )}
            </div>
          ) : (
            <div className="card p-5">
              <p className="eyebrow">Próximas</p>
              <ul className="mt-3 space-y-3">
                {active
                  .filter((a) => a.status === "confirmada" && new Date(a.endsAt) > now)
                  .slice(0, 6)
                  .map((a) => (
                    <li key={a.id}>
                      <Link href={`${q(day)}&cita=${a.id}`} scroll={false} className="flex items-center gap-3 text-sm">
                        <span className="tabular w-11 font-medium">{formatTime(a.startsAt)}</span>
                        <span className="size-2 rounded-full" style={{ background: a.barber.color }} aria-hidden />
                        <span className="min-w-0 flex-1 truncate">
                          {a.client.name} <span className="text-muted">· {a.service.name}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                {!active.some((a) => a.status === "confirmada" && new Date(a.endsAt) > now) && (
                  <li className="text-sm text-muted">No quedan citas pendientes este día.</li>
                )}
              </ul>
              {appts.some((a) => a.status === "cancelada") && (
                <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
                  {appts.filter((a) => a.status === "cancelada").length} cancelada(s) no se muestran en la grilla.
                </p>
              )}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{k}</dt>
      <dd className="text-right">{v}</dd>
    </div>
  );
}

function StatusButton({ id, status, label, cls }: { id: string; status: string; label: string; cls: string }) {
  return (
    <form action={setAppointmentStatusAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button className={`${cls} w-full`}>{label}</button>
    </form>
  );
}
