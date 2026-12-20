import { Suspense } from "react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { EmptyState, ListSkeleton, PageHeader } from "@/components/page-header";
import { db } from "@/lib/data";
import { createClientAction, updateClientAction } from "../actions";

export const metadata = { title: "Clientes" };

export default function Page({ searchParams }: PageProps<"/admin/clientes">) {
  return (
    <>
      <PageHeader title="Clientes" description="Se registran solos al reservar. También puedes agregarlos a mano." />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          <Suspense fallback={<ListSkeleton />}>
            <List searchParams={searchParams} />
          </Suspense>
        </div>
        <div className="card h-fit p-5">
          <h2 className="font-display text-2xl">Agregar cliente</h2>
          <ActionForm action={createClientAction} className="mt-4 grid gap-4">
            <ClientFields />
            <SubmitButton>Agregar</SubmitButton>
          </ActionForm>
        </div>
      </div>
    </>
  );
}

function ClientFields({ c }: { c?: { name: string; phone: string; email: string | null; notes: string | null } }) {
  return (
    <>
      <label className="block">
        <span className="label">Nombre</span>
        <input name="name" className="input" required defaultValue={c?.name} />
      </label>
      <label className="block">
        <span className="label">Teléfono</span>
        <input name="phone" className="input" inputMode="tel" placeholder="9 1234 5678" required defaultValue={c?.phone} />
      </label>
      <label className="block">
        <span className="label">Correo</span>
        <input name="email" type="email" className="input" defaultValue={c?.email ?? ""} />
      </label>
      <label className="block">
        <span className="label">Notas</span>
        <textarea name="notes" className="input" rows={2} placeholder="Preferencias, alergias…" defaultValue={c?.notes ?? ""} />
      </label>
    </>
  );
}

async function List({ searchParams }: { searchParams: PageProps<"/admin/clientes">["searchParams"] }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const clients = await (await db()).listClients(q);
  return (
    <>
      <form className="mb-4 flex gap-2" role="search">
        <input name="q" defaultValue={q} className="input" placeholder="Buscar por nombre o teléfono" aria-label="Buscar cliente" />
        <button className="btn btn-outline">Buscar</button>
      </form>
      {!clients.length ? (
        <EmptyState title={q ? "Sin resultados" : "Aún no hay clientes"} />
      ) : (
        <ul className="card divide-y divide-line">
          {clients.map((c) => (
            <li key={c.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-3.5">
                  <span className="grid size-9 place-items-center rounded-full bg-surface-2 text-sm font-medium text-ink-2" aria-hidden>
                    {c.name
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{c.name}</span>
                    <span className="tabular block text-sm text-muted">{c.phone}</span>
                  </span>
                  <span className="text-sm text-muted">
                    {c.visits} {c.visits === 1 ? "visita" : "visitas"}
                  </span>
                  <span className="text-sm text-muted transition-transform duration-200 group-open:rotate-90" aria-hidden>›</span>
                </summary>
                <ActionForm action={updateClientAction} className="grid gap-4 border-t border-line bg-bg/50 px-5 py-4 sm:grid-cols-2">
                  <input type="hidden" name="id" value={c.id} />
                  <ClientFields c={c} />
                  <div className="flex items-center gap-3 sm:col-span-2">
                    <SubmitButton className="btn btn-outline btn-sm">Guardar cambios</SubmitButton>
                    <a className="btn btn-ghost btn-sm" href={`https://wa.me/${c.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">
                      Abrir WhatsApp ↗
                    </a>
                  </div>
                </ActionForm>
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
