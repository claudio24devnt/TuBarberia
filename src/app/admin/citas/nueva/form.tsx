"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { formatCLP } from "@/lib/time";
import type { Barber, Service } from "@/lib/types";
import { adminSlotsAction, createAppointmentAction } from "../../actions";

type ClientLite = { name: string; phone: string; email: string | null };

export function NewAppointmentForm({
  services,
  barbers,
  clients,
  initialDay,
  minDay,
}: {
  services: Service[];
  barbers: Barber[];
  clients: ClientLite[];
  initialDay: string;
  minDay: string;
}) {
  const router = useRouter();
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [barberId, setBarberId] = useState("any");
  const [day, setDay] = useState(initialDay);
  const [time, setTime] = useState("");
  const [slots, setSlots] = useState<string[] | null>(null);
  const [loading, startLoading] = useTransition();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (!serviceId || !day) return;
    startLoading(async () => {
      const s = await adminSlotsAction(serviceId, barberId, day);
      setSlots(s);
      setTime((t) => (s.includes(t) ? t : ""));
    });
  }, [serviceId, barberId, day]);

  function onPhone(v: string) {
    const match = clients.find((c) => c.phone === v || c.phone.endsWith(v.replace(/\D/g, "")));
    if (match && v.replace(/\D/g, "").length >= 8) {
      setName(match.name);
      setEmail(match.email ?? "");
    }
  }

  if (!services.length || !barbers.length) {
    return <p className="card p-6 text-sm text-muted">Primero agrega al menos un servicio y un barbero activos.</p>;
  }

  return (
    <ActionForm action={createAppointmentAction} className="grid gap-6 lg:grid-cols-[1fr_20rem]" onSuccess={() => router.push(`/admin?day=${day}`)}>
      <div className="card grid gap-5 p-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <p className="eyebrow mb-3">Cliente</p>
        </div>
        <div>
          <label className="label" htmlFor="phone">Teléfono</label>
          <input id="phone" name="phone" className="input" inputMode="tel" placeholder="9 1234 5678" list="clientes" required onChange={(e) => onPhone(e.target.value)} />
          <datalist id="clientes">
            {clients.map((c) => (
              <option key={c.phone} value={c.phone}>{c.name}</option>
            ))}
          </datalist>
        </div>
        <div>
          <label className="label" htmlFor="name">Nombre</label>
          <input id="name" name="name" className="input" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="email">Correo (opcional)</label>
          <input id="email" name="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>

        <div className="border-t border-line pt-5 sm:col-span-2">
          <p className="eyebrow mb-3">Servicio</p>
        </div>
        <div>
          <label className="label" htmlFor="serviceId">Servicio</label>
          <select id="serviceId" name="serviceId" className="input" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.durationMin} min · {formatCLP(s.price)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="barberId">Barbero</label>
          <select id="barberId" name="barberId" className="input" value={barberId} onChange={(e) => setBarberId(e.target.value)}>
            <option value="any">Cualquiera disponible</option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="notes">Notas (opcional)</label>
          <textarea id="notes" name="notes" className="input" rows={2} />
        </div>
      </div>

      <div className="card flex flex-col gap-4 p-5">
        <div>
          <label className="label" htmlFor="day">Día</label>
          <input id="day" name="day" type="date" className="input" min={minDay} value={day} onChange={(e) => setDay(e.target.value)} required />
        </div>
        <div>
          <span className="label">Hora</span>
          <input type="hidden" name="time" value={time} />
          <div className={`grid grid-cols-4 gap-1.5 transition-opacity duration-150 ${loading ? "opacity-50" : ""}`}>
            {slots?.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setTime(s)}
                aria-pressed={time === s}
                className={`btn btn-sm tabular px-0 ${time === s ? "btn-primary" : "btn-outline"}`}
              >
                {s}
              </button>
            ))}
          </div>
          {slots && !slots.length && !loading && <p className="text-sm text-muted">No hay horas libres ese día.</p>}
        </div>
        <label className="flex items-center gap-2 text-sm text-ink-2">
          <input type="checkbox" name="notify" defaultChecked className="accent-brass" /> Enviar confirmación al cliente
        </label>
        <SubmitButton className="btn btn-primary mt-auto w-full" pendingLabel="Agendando…">
          Agendar {time && `a las ${time}`}
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
