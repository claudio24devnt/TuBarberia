import "server-only";
import { redirect } from "next/navigation";
import { isDemo } from "./data";
import { supabaseAuth } from "./supabase/server";

/** Verifica la sesión en cada Server Action del panel. En modo demo no hay login. */
export async function requireAdmin(): Promise<{ email: string | null }> {
  if (isDemo()) return { email: null };
  const sb = await supabaseAuth();
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect("/login");
  return { email: data.user.email ?? null };
}
