"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Agenda" },
  { href: "/admin/citas/nueva", label: "Nueva cita" },
  { href: "/admin/clientes", label: "Clientes" },
  { href: "/admin/reactivar", label: "Reactivar" },
  { href: "/admin/barberos", label: "Barberos" },
  { href: "/admin/servicios", label: "Servicios" },
  { href: "/admin/inventario", label: "Inventario" },
  { href: "/admin/apariencia", label: "Apariencia" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Panel" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:px-3 md:pb-0">
      {LINKS.map((l) => {
        const active = l.href === "/admin" ? path === "/admin" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-md px-3 py-2 text-sm transition-colors duration-150 ${
              active ? "bg-night-2 text-cream" : "text-cream/60 hover:bg-night-2/60 hover:text-cream"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
