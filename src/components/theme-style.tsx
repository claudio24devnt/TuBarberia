import { themeCss } from "@/lib/theme";
import { getTheme } from "@/lib/theme-server";

/** Inyecta los colores de la barbería como variables CSS. */
export async function ThemeStyle() {
  const theme = await getTheme();
  return <style id="tema">{themeCss(theme)}</style>;
}
