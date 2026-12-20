import { Suspense } from "react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { EmptyState, ListSkeleton, PageHeader } from "@/components/page-header";
import { db } from "@/lib/data";
import { formatCLP } from "@/lib/time";
import { adjustStockAction, createProductAction } from "../actions";

export const metadata = { title: "Inventario" };

const REASONS = ["Compra a proveedor", "Venta", "Uso interno", "Merma", "Ajuste de inventario"];

export default function Page() {
  return (
    <>
      <PageHeader title="Inventario" description="Productos de venta e insumos. Se avisa cuando el stock baja del mínimo." />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-6">
          <Suspense fallback={<ListSkeleton />}>
            <Products />
          </Suspense>
          <Suspense fallback={<ListSkeleton rows={3} />}>
            <Movements />
          </Suspense>
        </div>
        <div className="card h-fit p-5">
          <h2 className="font-display text-2xl">Agregar producto</h2>
          <ActionForm action={createProductAction} className="mt-4 grid grid-cols-2 gap-4">
            <label className="col-span-2">
              <span className="label">Nombre</span>
              <input name="name" className="input" required />
            </label>
            <label className="block">
              <span className="label">SKU</span>
              <input name="sku" className="input" />
            </label>
            <label className="block">
              <span className="label">Categoría</span>
              <select name="category" className="input" defaultValue="Venta">
                <option>Venta</option>
                <option>Insumo</option>
              </select>
            </label>
            <label className="block">
              <span className="label">Precio venta</span>
              <input name="price" type="number" min={0} className="input tabular" defaultValue={0} />
            </label>
            <label className="block">
              <span className="label">Costo</span>
              <input name="cost" type="number" min={0} className="input tabular" defaultValue={0} />
            </label>
            <label className="block">
              <span className="label">Stock inicial</span>
              <input name="stock" type="number" min={0} className="input tabular" defaultValue={0} />
            </label>
            <label className="block">
              <span className="label">Stock mínimo</span>
              <input name="minStock" type="number" min={0} className="input tabular" defaultValue={2} />
            </label>
            <div className="col-span-2">
              <SubmitButton className="btn btn-primary w-full">Agregar</SubmitButton>
            </div>
          </ActionForm>
        </div>
      </div>
    </>
  );
}

async function Products() {
  const products = await (await db()).listProducts();
  if (!products.length) return <EmptyState title="Inventario vacío">Agrega tus productos y los insumos que quieras controlar.</EmptyState>;
  const low = products.filter((p) => p.stock <= p.minStock);
  const value = products.reduce((s, p) => s + p.stock * p.cost, 0);
  return (
    <>
      <dl className="grid grid-cols-3 gap-3">
        <div className="card px-4 py-3">
          <dt className="eyebrow">Productos</dt>
          <dd className="tabular mt-1 text-xl font-medium">{products.length}</dd>
        </div>
        <div className="card px-4 py-3">
          <dt className="eyebrow">Stock bajo</dt>
          <dd className={`tabular mt-1 text-xl font-medium ${low.length ? "text-danger" : ""}`}>{low.length}</dd>
        </div>
        <div className="card px-4 py-3">
          <dt className="eyebrow">Valor a costo</dt>
          <dd className="tabular mt-1 text-xl font-medium">{formatCLP(value)}</dd>
        </div>
      </dl>
      <ul className="card divide-y divide-line">
        {products.map((p) => (
          <li key={p.id}>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-3.5">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{p.name}</span>
                  <span className="block text-sm text-muted">
                    {[p.category, p.sku, p.price ? formatCLP(p.price) : null].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {p.stock <= p.minStock && <span className="badge badge-danger">Stock bajo</span>}
                <span className="tabular w-14 text-right text-lg font-medium">{p.stock}</span>
                <span className="text-sm text-muted transition-transform duration-200 group-open:rotate-90" aria-hidden>›</span>
              </summary>
              <ActionForm action={adjustStockAction} className="grid grid-cols-2 gap-3 border-t border-line bg-bg/50 px-5 py-4 sm:grid-cols-[auto_6rem_1fr_auto] sm:items-end">
                <input type="hidden" name="productId" value={p.id} />
                <fieldset className="col-span-2 flex overflow-hidden rounded-md border border-line-strong sm:col-span-1">
                  <legend className="sr-only">Tipo de movimiento</legend>
                  {[
                    ["in", "Entrada"],
                    ["out", "Salida"],
                  ].map(([v, l], i) => (
                    <label key={v} className="cursor-pointer">
                      <input type="radio" name="direction" value={v} defaultChecked={i === 0} className="peer sr-only" />
                      <span className="block px-3 py-2 text-sm transition-colors duration-150 peer-checked:bg-ink peer-checked:text-surface peer-focus-visible:underline">{l}</span>
                    </label>
                  ))}
                </fieldset>
                <label className="block">
                  <span className="label">Cantidad</span>
                  <input name="qty" type="number" min={1} defaultValue={1} className="input tabular" required />
                </label>
                <label className="block">
                  <span className="label">Motivo</span>
                  <select name="reason" className="input">
                    {REASONS.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <SubmitButton className="btn btn-outline">Registrar</SubmitButton>
              </ActionForm>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}

async function Movements() {
  const moves = await (await db()).listStockMovements(15);
  if (!moves.length) return null;
  return (
    <section className="card overflow-hidden">
      <h2 className="eyebrow px-4 pt-4">Últimos movimientos</h2>
      <table className="table mt-2">
        <thead>
          <tr>
            <th>Producto</th>
            <th>Motivo</th>
            <th className="text-right">Cantidad</th>
          </tr>
        </thead>
        <tbody>
          {moves.map((m) => (
            <tr key={m.id}>
              <td>{m.productName}</td>
              <td className="text-muted">{m.reason}</td>
              <td className={`tabular text-right font-medium ${m.qty > 0 ? "text-ok" : "text-danger"}`}>
                {m.qty > 0 ? `+${m.qty}` : m.qty}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
