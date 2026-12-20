"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "@/components/forms";
import { supabaseAuth } from "@/lib/supabase/server";

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = String(fd.get("email") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const sb = await supabaseAuth();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, error: "Correo o contraseña incorrectos" };
  redirect("/admin");
}

export async function logoutAction() {
  const sb = await supabaseAuth();
  await sb.auth.signOut();
  redirect("/login");
}
