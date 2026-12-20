import { describe, expect, it } from "vitest";
import { contrastRatio, DEFAULT_THEME, readableOn, sanitizeTheme, themeCss } from "@/lib/theme";

describe("tema", () => {
  it("texto claro sobre fondo oscuro y oscuro sobre fondo claro", () => {
    expect(readableOn("#161411")).toBe("#efe7d9");
    expect(readableOn("#fafafa")).toBe("#1c1a17");
  });

  it("contraste blanco/negro es 21", () => {
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 0);
  });

  it("descarta valores inválidos", () => {
    expect(sanitizeTheme({ background: "red", accent: "#ABCDEF", heroImageUrl: "javascript:alert(1)" })).toEqual({
      background: DEFAULT_THEME.background,
      accent: "#abcdef",
      heroImageUrl: null,
    });
  });

  it("no permite inyectar CSS por la URL de imagen", () => {
    const css = themeCss({ ...DEFAULT_THEME, heroImageUrl: 'https://x.cl/a.jpg");}body{display:none' });
    expect(css).not.toContain("display:none");
    expect(css).toContain("--hero-image:none");
  });

  it("genera variables con la imagen válida", () => {
    const css = themeCss({ background: "#fafafa", accent: "#1f1f1f", heroImageUrl: "https://x.cl/local.jpg" });
    expect(css).toContain("--night:#fafafa");
    expect(css).toContain("--cream:#1c1a17");
    expect(css).toContain('--hero-image:url("https://x.cl/local.jpg")');
  });
});

describe("URL de imagen", () => {
  it("rechaza intentos de cerrar la etiqueta style", () => {
    expect(sanitizeTheme({ heroImageUrl: "https://x.cl/</style><script>alert(1)</script>" }).heroImageUrl).toBeNull();
  });
});
