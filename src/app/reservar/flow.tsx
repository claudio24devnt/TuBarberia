"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState, useTransition } from "react";
import { formatCLP, formatDayLong, formatDayShort } from "@/lib/time";
import { publicBookAction, publicSlotsAction, type BookingResult } from "./actions";

type ServiceLite = { id: string; name: string; description: string | null; durationMin: number; price: number };
type BarberLite = { id: string; name: string; color: string };
type Step = 0 | 1 | 2 | 3 | 4;

const STEPS = ["Servicio", "Barbero", "Fecha y hora", "Tus datos"];

export function BookingFlow({ services, barbers, days }: { services: ServiceLite[]; barbers: BarberLite[]; days: { day: string; closed: boolean }[] }) {
  const reduce = useReducedMotion();
  const [step, setStep] = useState<Step>(0);
  const [dir, setDir] = useState(1);
  const [service, setService] = useState<ServiceLite | null>(null);
  const [barber, setBarber] = useState<BarberLite | "any" | null>(null);
  const [day, setDay] = useState<string>(days.find((d) => !d.closed)?.day ?? days[0].day);
  const [time, setTime] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [loadingSlots, startSlots] = useTransition();
  const [submitting, startSubmit] = useTransition();
  const [result, setResult] = useState<BookingResult | null>(null);

  const go = (s: Step) => {
    setDir(s > step ? 1 : -1);
    setStep(s);
  };

  useEffect(() => {
    if (step !== 2 || !service || !barber) return;
    startSlots(async () => {
      const s = await publicSlotsAction(service.id, barber === "any" ? "any" : barber.id, day);
      setSlots(s);
      setTime((t) => (t && s.includes(t) ? t : null));
    });
  }, [step, service, barber, day]);

  function submit(fd: FormData) {
    if (!service || !barber || !time) return;
    startSubmit(async () => {
      const r = await publicBookAction({
        serviceId: service.id,
        barberId: barber === "any" ? "any" : barber.id,
        day,
        time,
        name: String(fd.get("name") ?? ""),
        phone: String(fd.get("phone") ?? ""),
        email: String(fd.get("email") ?? ""),
        notes: String(fd.get("notes") ?? ""),
        website: String(fd.get("website") ?? ""),
      });
      setResult(r);
      if (r.ok) go(4);
      else if (r.error.includes("se acaba de tomar")) {
        setTime(null);
        go(2);
      }
    });
  }

  if (!services.length || !barbers.length) {
    return <p className="card p-6 text-center text-muted">Las reservas online aún no están disponibles. Escríbenos para agendar.</p>;
  }

  const variants = {
    enter: (d: number) => ({ opacity: 0, x: reduce ? 0 : d * 16 }),
    center: { opacity: 1, x: 0 },
    exit: (d: number) => ({ opacity: 0, x: reduce ? 0 : d * -16 }),
  };

  return (
    <div>
      {step < 4 && (
        <ol className="mb-8 flex gap-2" aria-label="Pasos">
          {STEPS.map((label, i) => (
            <li key={label} className="flex-1">
              <button
                type="button"
                disabled={i >= step}
                onClick={() => go(i as Step)}
                className="group w-full text-left disabled:cursor-default"
                aria-current={i === step ? "step" : undefined}
              >
                <span className={`block h-1 rounded-full transition-colors duration-300 ${i <= step ? "bg-ink" : "bg-line"}`} />
                <span className={`mt-2 block text-xs ${i === step ? "font-medium text-ink" : "text-muted"} ${i < step ? "group-hover:text-ink" : ""}`}>
                  {label}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.section
          key={step}
          custom={dir}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        >
          {step === 0 && (
            <>
              <h1 className="font-display text-4xl">¿Qué te hacemos?</h1>
              <ul className="mt-6 space-y-2">
                {services.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setService(s);
                        go(1);
                      }}
                      className={`card flex w-full items-center gap-4 p-4 text-left transition-[border-color,transform] duration-150 hover:border-ink active:scale-[0.99] ${
                        service?.id === s.id ? "border-ink" : ""
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{s.name}</span>
                        {s.description && <span className="block text-sm text-muted">{s.description}</span>}
                      </span>
                      <span className="text-right">
                        <span className="tabular block font-medium">{formatCLP(s.price)}</span>
                        <span className="tabular block text-xs text-muted">{s.durationMin} min</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          {step === 1 && (
            <>
              <h1 className="font-display text-4xl">¿Con quién?</h1>
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                {(["any", ...barbers] as const).map((b) => {
                  const isAny = b === "any";
                  const selected = isAny ? barber === "any" : barber !== "any" && barber?.id === b.id;
                  return (
                    <button
                      key={isAny ? "any" : b.id}
                      type="button"
                      onClick={() => {
                        setBarber(b);
                        go(2);
                      }}
                      className={`card flex items-center gap-3 p-4 text-left transition-[border-color,transform] duration-150 hover:border-ink active:scale-[0.99] ${selected ? "border-ink" : ""}`}
                    >
                      <span
                        className="grid size-10 place-items-center rounded-full text-sm font-medium text-white"
                        style={{ background: isAny ? "var(--ink)" : b.color }}
                        aria-hidden
                      >
                        {isAny ? "✦" : b.name[0]}
                      </span>
                      <span>
                        <span className="block font-medium">{isAny ? "Cualquiera" : b.name}</span>
                        <span className="block text-sm text-muted">{isAny ? "Más horas disponibles" : "Barbero"}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h1 className="font-display text-4xl">¿Cuándo?</h1>
              <div className="-mx-5 mt-6 overflow-x-auto px-5 pb-2 [scrollbar-width:none]">
                <div className="flex gap-2">
                  {days.map(({ day: d, closed }) => {
                    const f = formatDayShort(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        disabled={closed}
                        onClick={() => setDay(d)}
                        aria-pressed={day === d}
                        className={`flex w-16 shrink-0 flex-col items-center rounded-lg border py-2.5 transition-colors duration-150 disabled:opacity-35 ${
                          day === d ? "border-ink bg-ink text-surface" : "border-line bg-surface hover:border-ink"
                        }`}
                      >
                        <span className="text-xs capitalize opacity-70">{f.weekday}</span>
                        <span className="tabular text-sm font-medium">{f.date}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="mt-6 text-sm text-muted">{formatDayLong(day)}</p>
              <div className={`mt-3 grid grid-cols-4 gap-2 transition-opacity duration-150 sm:grid-cols-6 ${loadingSlots ? "opacity-40" : ""}`} aria-busy={loadingSlots}>
                {slots?.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setTime(s)}
                    aria-pressed={time === s}
                    className={`btn tabular px-0 ${time === s ? "btn-primary" : "btn-outline"}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {slots && !slots.length && !loadingSlots && <p className="mt-2 text-sm text-muted">No quedan horas este día. Prueba con otro.</p>}
              {result && !result.ok && <p role="alert" className="mt-4 text-sm text-danger">{result.error}</p>}
              <button type="button" className="btn btn-primary sticky bottom-4 mt-8 h-12 w-full shadow-md sm:static sm:h-10 sm:w-auto sm:shadow-none" disabled={!time} onClick={() => go(3)}>
                Continuar
              </button>
            </>
          )}

          {step === 3 && service && barber && time && (
            <>
              <h1 className="font-display text-4xl">Tus datos</h1>
              <div className="card mt-6 flex flex-wrap gap-x-6 gap-y-1 p-4 text-sm">
                <span className="font-medium">{service.name}</span>
                <span className="text-muted">{barber === "any" ? "Cualquier barbero" : barber.name}</span>
                <span className="text-muted">
                  {formatDayLong(day)}, {time}
                </span>
              </div>
              <form action={submit} className="mt-6 grid gap-4">
                <label>
                  <span className="label">Nombre</span>
                  <input name="name" className="input" autoComplete="name" required minLength={2} />
                </label>
                <label>
                  <span className="label">WhatsApp</span>
                  <input name="phone" className="input" inputMode="tel" autoComplete="tel" placeholder="9 1234 5678" required />
                  <span className="mt-1 block text-xs text-muted">Te enviaremos la confirmación y un recordatorio.</span>
                </label>
                <label>
                  <span className="label">Correo (opcional)</span>
                  <input name="email" type="email" className="input" autoComplete="email" />
                </label>
                <label>
                  <span className="label">¿Algo que debamos saber? (opcional)</span>
                  <textarea name="notes" className="input" rows={2} maxLength={300} />
                </label>
                <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
                {result && !result.ok && <p role="alert" className="text-sm text-danger">{result.error}</p>}
                <button className="btn btn-brass h-12 text-base" disabled={submitting} aria-busy={submitting}>
                  {submitting ? "Reservando…" : `Confirmar reserva · ${formatCLP(service.price)}`}
                </button>
              </form>
            </>
          )}

          {step === 4 && result?.ok && (
            <div className="py-8 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-full bg-ok-soft text-2xl text-ok" aria-hidden>
                ✓
              </div>
              <h1 className="font-display mt-6 text-4xl">¡Listo, {result.summary.name}!</h1>
              <p className="mx-auto mt-3 max-w-sm text-muted">
                Tu hora quedó reservada: <strong className="font-medium text-ink">{result.summary.service}</strong> con {result.summary.barber}, el{" "}
                {result.summary.day.toLowerCase()} a las {result.summary.time}.
              </p>
              <button
                type="button"
                className="btn btn-outline mt-8"
                onClick={() => {
                  setResult(null);
                  setTime(null);
                  go(0);
                }}
              >
                Hacer otra reserva
              </button>
            </div>
          )}
        </motion.section>
      </AnimatePresence>
    </div>
  );
}
