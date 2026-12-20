import Link from "next/link";
import { SHOP } from "@/lib/config";
import { isDemo } from "@/lib/data";
import { LoginForm } from "./form";

export const metadata = { title: "Ingresar" };

export default function LoginPage() {
  const demo = isDemo();
  return (
    <main className="grid min-h-dvh place-items-center bg-night px-4">
      <div className="w-full max-w-sm">
        <Link href="/" className="font-display block text-center text-4xl text-cream">
          {SHOP.name}
        </Link>
        <div className="card mt-8 p-6">
          <h1 className="font-display text-2xl">Panel de gestión</h1>
          {demo ? (
            <div className="mt-4 space-y-4 text-sm text-muted">
              <p>Estás en modo demo: no hay login hasta que configures Supabase.</p>
              <Link href="/admin" className="btn btn-primary w-full">
                Entrar al panel
              </Link>
            </div>
          ) : (
            <LoginForm />
          )}
        </div>
      </div>
    </main>
  );
}
