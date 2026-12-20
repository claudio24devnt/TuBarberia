import Link from "next/link";
import { SHOP } from "@/lib/config";
import { isDemo } from "@/lib/data";
import { logoutAction } from "../login/actions";
import { AdminNav } from "./nav";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  const demo = isDemo();
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="border-b border-line bg-night text-cream md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:border-b-0">
        <div className="flex items-center justify-between px-5 py-4 md:block md:py-6">
          <Link href="/admin" className="font-display text-2xl text-cream">
            {SHOP.name}
          </Link>
          <p className="hidden text-xs text-cream/50 md:mt-1 md:block">Panel de gestión</p>
        </div>
        <AdminNav />
        <div className="hidden px-5 pb-6 md:absolute md:bottom-0 md:block">
          <Link href="/reservar" className="text-xs text-cream/60 underline-offset-4 hover:text-cream hover:underline">
            Ver página de reservas ↗
          </Link>
          {!demo && (
            <form action={logoutAction} className="mt-3">
              <button className="text-xs text-cream/60 hover:text-cream">Cerrar sesión</button>
            </form>
          )}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        {demo && (
          <div className="border-b border-warn/20 bg-warn-soft px-6 py-2 text-xs text-warn">
            Modo demo: los datos son de ejemplo y se pierden al reiniciar. Configura Supabase para guardarlos.
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
