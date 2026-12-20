import "server-only";
import { connection } from "next/server";
import type { Repo } from "../types";
import { memoryRepo } from "./memory";
import { supabaseRepo } from "./supabase";

/** Modo demo: sin Supabase configurado se usan datos en memoria. */
export const isDemo = () => !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY;

export function repo(): Repo {
  return isDemo() ? memoryRepo : supabaseRepo;
}

/** Para Server Components: espera la petición (render dinámico, datos siempre frescos) y devuelve el repositorio. */
export async function db(): Promise<Repo> {
  await connection();
  return repo();
}
