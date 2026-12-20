import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { repo } from "./data";
import { sanitizeTheme, type ShopTheme } from "./theme";

export const THEME_TAG = "apariencia";

/** Tema guardado, en caché hasta que se cambie desde el panel (updateTag). */
export async function getTheme(): Promise<ShopTheme> {
  "use cache";
  cacheTag(THEME_TAG);
  cacheLife("max");
  try {
    return sanitizeTheme(await repo().getTheme());
  } catch (e) {
    console.error("[tema] no se pudo leer, se usa el predeterminado", e);
    return sanitizeTheme(null);
  }
}
