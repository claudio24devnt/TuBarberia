import { Suspense } from "react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { EmptyState, ListSkeleton, PageHeader } from "@/components/page-header";
import { db } from "@/lib/data";
import { createBarberAction, updateBarberAction } from "../actions";

export const metadata = { title: "Barberos" };

const COLORS = ["#a6763a", "#5b7c6f", "#8a5a6b", "#4f6787", "#9a5b3c", "#6b6b4f"];

export default function Page() {
  return (
    <>
      <PageHeader title="Barberos" description="Quién atiende. Los inactivos no aparecen en las reservas." />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Suspense fallback={<ListSkeleton />}>
          <List />
        </Suspense>
        <div className="card h-fit p-5">
          <h2 className="font-display text-2xl">Agregar barbero</h2>
          <ActionForm action={createBarberAction} className="mt-4 grid gap-4">
            <BarberFields />
            <SubmitButton>Agregar</SubmitButton>
          </ActionForm>
        </div>
      </div>
    </>
  );
}

function BarberFields({ b }: { b?: { name: string; phone: string | null; email: string | null; color: string } }) {
  return (
    <>
      <label className="block">
        <span className="label">Nombre</span>
        <input name="name" className="input" required defaultValue={b?.name} />
      </label>
      <label className="block">
        <span className="label">Teléfono</span>
        <input name="phone" className="input" inputMode="tel" defaultValue={b?.phone ?? ""} />
      </label>
      <label className="block">
        <span className="label">Correo</span>
        <input name="email" type="email" className="input" defaultValue={b?.email ?? ""} />
      </label>
      <fieldset>
        <legend className="label">Color en la agenda</legend>
        <div className="flex gap-2">
          {COLORS.map((c, i) => (
            <label key={c} className="relative cursor-pointer">
              <input type="radio" name="color" value={c} defaultChecked={b ? b.color === c : i === 0} className="peer sr-only" />
              <span
                className="block size-7 rounded-full ring-offset-2 ring-offset-surface transition-shadow duration-150 peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:ring-2 peer-focus-visible:ring-brass"
                style={{ background: c }}
              />
              <span className="sr-only">{c}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

async function List() {
  const barbers = await (await db()).listBarbers();
  if (!barbers.length) return <EmptyState title="Sin barberos">Agrega el primero con el formulario.</EmptyState>;
  return (
    <ul className="card divide-y divide-line">
      {barbers.map((b) => (
        <li key={b.id}>
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4">
              <span className="size-3 rounded-full" style={{ background: b.color }} aria-hidden />
              <span className="flex-1">
                <span className="font-medium">{b.name}</span>
                {b.phone && <span className="ml-2 text-sm text-muted">{b.phone}</span>}
              </span>
              {!b.active && <span className="badge">Inactivo</span>}
              <span className="text-sm text-muted transition-transform duration-200 group-open:rotate-90" aria-hidden>›</span>
            </summary>
            <ActionForm action={updateBarberAction} className="grid gap-4 border-t border-line bg-bg/50 px-5 py-4 sm:grid-cols-2">
              <input type="hidden" name="id" value={b.id} />
              <BarberFields b={b} />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="active" defaultChecked={b.active} className="accent-brass" /> Activo
              </label>
              <div className="sm:col-span-2">
                <SubmitButton className="btn btn-outline btn-sm">Guardar cambios</SubmitButton>
              </div>
            </ActionForm>
          </details>
        </li>
      ))}
    </ul>
  );
}
