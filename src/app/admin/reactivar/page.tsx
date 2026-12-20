import { Suspense } from "react";
import { EmptyState, ListSkeleton, PageHeader } from "@/components/page-header";
import { SHOP } from "@/lib/config";
import { db } from "@/lib/data";
import { rebookMessage, rebookSuggestions, type RebookStatus } from "@/lib/insights";
import { formatCLP, formatDayLong, toZoned } from "@/lib/time";

export const metadata = { title: "Reactivar clientes" };

function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

const STATUS: Record<RebookStatus, { label: string; cls: string; hint: string }> = {
  atrasado: { label: "Atrasado", cls: "badge-danger", hint: "Ya pasó su fecha habitual" },
  pronto: { label: "Le toca pronto", cls: "badge-brass", hint: "Dentro de los próximos 7 días" },
  inactivo: { label: "Inactivo", cls: "badge", hint: "Lleva más de un ciclo sin venir" },
};

export default function Page() {
  return (
    <>
      <PageHeader
        title="Reactivar clientes"
        description="Según el historial de cada cliente, estos son los que deberían volver pronto y aún no tienen hora."
      />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Suggestions />
      </Suspense>
    </>
  );
}

async function Suggestions() {
  const r = await db();
  const now = new Date();
  const [history, upcoming] = await Promise.all([
    r.listAppointments({ from: new Date(now.getTime() - 365 * 86_400_000), to: now }),
    r.listAppointments({ from: now, to: new Date(now.getTime() + 90 * 86_400_000) }),
  ]);
  const list = rebookSuggestions(history, upcoming, now);
  const url = `${siteUrl()}/reservar`;
  const counts = { atrasado: 0, pronto: 0, inactivo: 0 } as Record<RebookStatus, number>;
  list.forEach((s) => counts[s.status]++);
  const atRisk = list.filter((s) => s.status !== "pronto").reduce((sum, s) => sum + s.totalSpent / s.visits, 0);

  if (!list.length) {
    return (
      <EmptyState title="Nadie pendiente por ahora">
        Cuando haya clientes con visitas completadas que ya deberían volver, aparecerán aquí. Marca las citas como &quot;Completada&quot; en la agenda para alimentar el análisis.
      </EmptyState>
    );
  }

  return (
    <>
      <dl className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {(Object.keys(STATUS) as RebookStatus[]).map((k) => (
          <div key={k} className="card px-4 py-3" title={STATUS[k].hint}>
            <dt className="eyebrow">{STATUS[k].label}</dt>
            <dd className="tabular mt-1 text-xl font-medium">{counts[k]}</dd>
          </div>
        ))}
        <div className="card px-4 py-3" title="Ticket promedio de los clientes atrasados e inactivos">
          <dt className="eyebrow">Por recuperar</dt>
          <dd className="tabular mt-1 text-xl font-medium">{formatCLP(atRisk)}</dd>
        </div>
      </dl>

      <ul className="card divide-y divide-line">
        {list.map((s) => {
          const lastDay = toZoned(new Date(s.lastVisit)).day;
          const msg = rebookMessage(s, SHOP.name, url);
          return (
            <li key={s.client.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
              <div className="min-w-48 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{s.client.name}</span>
                  <span className={`badge ${STATUS[s.status].cls}`}>{STATUS[s.status].label}</span>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {s.favoriteService} con {s.favoriteBarber} · última vez el {formatDayLong(lastDay).toLowerCase()}
                </p>
              </div>
              <dl className="grid grid-cols-3 gap-6 text-sm md:w-80">
                <div>
                  <dt className="text-xs text-muted">Frecuencia</dt>
                  <dd className="tabular">
                    cada {s.cycleDays} días{!s.cycleFromHistory && <span className="text-muted">*</span>}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">{s.daysOverdue > 0 ? "Atraso" : "Le toca en"}</dt>
                  <dd className="tabular">{Math.abs(s.daysOverdue)} días</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Visitas</dt>
                  <dd className="tabular">
                    {s.visits} · {formatCLP(s.totalSpent)}
                  </dd>
                </div>
              </dl>
              <a
                className="btn btn-outline btn-sm"
                href={`https://wa.me/${s.client.phone.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`}
                target="_blank"
                rel="noreferrer"
              >
                Invitar por WhatsApp ↗
              </a>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted">
        * Con una sola visita se asume un ciclo de 30 días. El botón abre WhatsApp con el mensaje listo; enviarlo así no tiene costo.
      </p>
    </>
  );
}
