// Apariencia personalizable del sitio público. Los colores se aplican como variables CSS.

export type ShopTheme = {
  /** Fondo de la portada (hex). */
  background: string;
  /** Color de acento: botones principales y detalles (hex). */
  accent: string;
  /** Imagen de fondo opcional de la portada (URL https). */
  heroImageUrl: string | null;
};

export const DEFAULT_THEME: ShopTheme = { background: "#161411", accent: "#a6763a", heroImageUrl: null };

export const THEME_PRESETS: { name: string; theme: Omit<ShopTheme, "heroImageUrl"> }[] = [
  { name: "Clásico", theme: { background: "#161411", accent: "#a6763a" } },
  { name: "Azul noche", theme: { background: "#0f1724", accent: "#c9a227" } },
  { name: "Verde botella", theme: { background: "#10201a", accent: "#c08a5a" } },
  { name: "Burdeo", theme: { background: "#2a1115", accent: "#d4a373" } },
  { name: "Hueso", theme: { background: "#efe9df", accent: "#8a4b2d" } },
  { name: "Blanco", theme: { background: "#fafafa", accent: "#1f1f1f" } },
];

const HEX = /^#[0-9a-f]{6}$/i;
/** URL https sin caracteres que permitan salir del valor CSS o de la etiqueta <style>. */
const SAFE_URL = /^https:\/\/[^\s"'()<>\\]+$/;
export const isSafeImageUrl = (v: string) => SAFE_URL.test(v);
export const isHex = (v: string) => HEX.test(v);

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Luminancia relativa WCAG (0 = negro, 1 = blanco). */
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Texto legible sobre un color: crema sobre fondos oscuros, tinta sobre claros. */
export function readableOn(hex: string): string {
  return contrastRatio(hex, "#efe7d9") >= contrastRatio(hex, "#1c1a17") ? "#efe7d9" : "#1c1a17";
}

/** Normaliza un tema guardado: valores inválidos vuelven al predeterminado. */
export function sanitizeTheme(t: Partial<ShopTheme> | null | undefined): ShopTheme {
  const url = t?.heroImageUrl?.trim();
  return {
    background: t?.background && isHex(t.background) ? t.background.toLowerCase() : DEFAULT_THEME.background,
    accent: t?.accent && isHex(t.accent) ? t.accent.toLowerCase() : DEFAULT_THEME.accent,
    heroImageUrl: url && isSafeImageUrl(url) ? url : null,
  };
}

/** Variables CSS que sobreescriben los tokens de globals.css. */
export function themeCss(theme: ShopTheme): string {
  const t = sanitizeTheme(theme);
  const fg = readableOn(t.background);
  const accentFg = readableOn(t.accent) === "#efe7d9" ? "#ffffff" : "#1c1a17";
  const surface2 = `color-mix(in srgb, ${t.background} 88%, ${fg})`;
  return `:root{--night:${t.background};--night-2:${surface2};--cream:${fg};--brass:${t.accent};--brass-ink:color-mix(in srgb, ${t.accent} 72%, #000);--brass-soft:color-mix(in srgb, ${t.accent} 16%, #fff);--brass-fg:${accentFg};--hero-image:${t.heroImageUrl ? `url("${t.heroImageUrl}")` : "none"};}`;
}
