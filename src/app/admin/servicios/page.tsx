import { Suspense } from "react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { EmptyState, ListSkeleton, PageHeader } from "@/components/page-header";
import { db } from "@/lib/data";
import { formatCLP } from "@/lib/time";
import type { Service } from "@/lib/types";
import { createServiceAction, updateServiceAction } from "../actions";

export const metadata = { title: "Servicios" };

export default function Page() {
  return (
    <>
      <PageHeader title="Servicios" description="Lo que se puede reservar, con su duración y precio." />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Suspense fallback={<ListSkeleton />}>
          <List />
        </Suspense>
        <div className="card h-fit p-5">
          <h2 className="font-display text-2xl">Agregar servicio</h2>
          <ActionForm action={createServiceAction} className="mt-4 grid grid-cols-2 gap-4">
            <ServiceFields />
            <div className="col-span-2">
              <SubmitButton className="btn btn-primary w-full">Agregar</SubmitButton>
            </div>
          </ActionForm>
        </div>
      </div>
    </>
  );
}

function ServiceFields({ s }: { s?: Service }) {
  return (
    <>
      <label className="col-span-2">
        <span className="label">Nombre</span>
        <input name="name" className="input" required defaultValue={s?.name} />
      </label>
      <label className="block">
        <span className="label">Duración (min)</span>
        <input name="durationMin" type="number" min={5} step={5} className="input tabular" required defaultValue={s?.durationMin ?? 30} />
      </label>
      <label className="block">
        <span className="label">Precio (CLP)</span>
        <input name="price" type="number" min={0} step={500} className="input tabular" required defaultValue={s?.price ?? 10000} />
      </label>
      <label className="col-span-2">
        <span className="label">Descripción</span>
        <input name="description" className="input" defaultValue={s?.description ?? ""} />
      </label>
    </>
  );
}

async function List() {
  const services = await (await db()).listServices();
  if (!services.length) return <EmptyState title="Sin servicios">Agrega el primero con el formulario.</EmptyState>;
  return (
    <ul className="card divide-y divide-line">
      {services.map((s) => (
        <li key={s.id}>
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-4">
              <span className="min-w-0 flex-1">
                <span className="font-medium">{s.name}</span>
                {s.description && <span className="block truncate text-sm text-muted">{s.description}</span>}
              </span>
              {!s.active && <span className="badge">Inactivo</span>}
              <span className="tabular text-sm text-muted">{s.durationMin} min</span>
              <span className="tabular w-20 text-right font-medium">{formatCLP(s.price)}</span>
              <span className="text-sm text-muted transition-transform duration-200 group-open:rotate-90" aria-hidden>›</span>
            </summary>
            <ActionForm action={updateServiceAction} className="grid grid-cols-2 gap-4 border-t border-line bg-bg/50 px-5 py-4">
              <input type="hidden" name="id" value={s.id} />
              <ServiceFields s={s} />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="active" defaultChecked={s.active} className="accent-brass" /> Activo
              </label>
              <div className="col-span-2">
                <SubmitButton className="btn btn-outline btn-sm">Guardar cambios</SubmitButton>
              </div>
            </ActionForm>
          </details>
        </li>
      ))}
    </ul>
  );
}
