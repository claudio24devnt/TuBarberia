"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { contrastRatio, DEFAULT_THEME, isHex, isSafeImageUrl, readableOn, THEME_PRESETS, type ShopTheme } from "@/lib/theme";
import { saveThemeAction } from "../actions";

export function ThemeEditor({ initial, shopName }: { initial: ShopTheme; shopName: string }) {
  const [background, setBackground] = useState(initial.background);
  const [accent, setAccent] = useState(initial.accent);
  const [image, setImage] = useState(initial.heroImageUrl ?? "");

  const bg = isHex(background) ? background : DEFAULT_THEME.background;
  const ac = isHex(accent) ? accent : DEFAULT_THEME.accent;
  const fg = readableOn(bg);
  const accentFg = readableOn(ac) === "#efe7d9" ? "#ffffff" : "#1c1a17";
  const accentContrast = contrastRatio(ac, bg);
  const validImage = isSafeImageUrl(image.trim());

  return (
    <ActionForm action={saveThemeAction} className="grid gap-6 lg:grid-cols-[22rem_1fr]">
      <div className="card flex flex-col gap-5 p-5">
        <fieldset>
          <legend className="label">Estilos predefinidos</legend>
          <div className="grid grid-cols-3 gap-2">
            {THEME_PRESETS.map((p) => {
              const active = p.theme.background === bg && p.theme.accent === ac;
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setBackground(p.theme.background);
                    setAccent(p.theme.accent);
                  }}
                  aria-pressed={active}
                  className={`flex flex-col items-start gap-2 rounded-md border p-2 text-left text-xs transition-[border-color,transform] duration-150 active:scale-[0.97] ${
                    active ? "border-ink" : "border-line hover:border-line-strong"
                  }`}
                >
                  <span className="flex h-8 w-full items-end rounded p-1" style={{ background: p.theme.background }}>
                    <span className="h-2 w-6 rounded-sm" style={{ background: p.theme.accent }} />
                  </span>
                  {p.name}
                </button>
              );
            })}
          </div>
        </fieldset>

        <ColorField label="Color de fondo" name="background" value={background} onChange={setBackground} />
        <ColorField label="Color de acento" name="accent" value={accent} onChange={setAccent} />
        {accentContrast < 2 && (
          <p className="-mt-3 text-xs text-warn">El acento se distingue poco del fondo; prueba un tono más claro u oscuro.</p>
        )}

        <label>
          <span className="label">Imagen de portada (opcional)</span>
          <input
            name="heroImageUrl"
            type="url"
            className="input"
            placeholder="https://…/foto-local.jpg"
            value={image}
            onChange={(e) => setImage(e.target.value)}
          />
          <span className="mt-1 block text-xs text-muted">Se muestra detrás del título, oscurecida con el color de fondo para que el texto se lea.</span>
        </label>

        <div className="mt-auto flex gap-2">
          <SubmitButton className="btn btn-primary flex-1">Guardar</SubmitButton>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setBackground(DEFAULT_THEME.background);
              setAccent(DEFAULT_THEME.accent);
              setImage("");
            }}
          >
            Restablecer
          </button>
        </div>
      </div>

      <div>
        <p className="eyebrow mb-2">Vista previa</p>
        <div
          className="overflow-hidden rounded-xl border border-line bg-cover bg-center shadow-md"
          style={{
            backgroundColor: bg,
            color: fg,
            backgroundImage: `linear-gradient(to bottom, color-mix(in srgb, ${bg} 70%, transparent), ${bg} 85%)${validImage ? `, url("${image.trim()}")` : ""}`,
          }}
          aria-label="Vista previa de la portada"
        >
          <div className="flex items-center justify-between px-6 py-4 text-sm">
            <span className="font-display text-xl">{shopName}</span>
            <span style={{ opacity: 0.6 }}>Ingresar</span>
          </div>
          <div className="px-6 pb-10 pt-8">
            <p className="text-xs uppercase tracking-widest" style={{ opacity: 0.5 }}>
              Barbería
            </p>
            <p className="font-display mt-3 text-5xl leading-[0.95]">
              Tu corte,
              <br />
              <em style={{ color: ac }}>a tu hora.</em>
            </p>
            <p className="mt-4 max-w-xs text-sm" style={{ opacity: 0.7 }}>
              Elige servicio, barbero y horario en menos de un minuto.
            </p>
            <span className="btn mt-6 h-11 px-5" style={{ background: ac, color: accentFg }}>
              Reservar hora
            </span>
          </div>
        </div>
      </div>
    </ActionForm>
  );
}

function ColorField({ label, name, value, onChange }: { label: string; name: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="label" htmlFor={`${name}-hex`}>
        {label}
      </label>
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={`${label} (selector)`}
          value={isHex(value) ? value : "#000000"}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-12 cursor-pointer rounded-md border border-line-strong bg-surface p-1"
        />
        <input
          id={`${name}-hex`}
          name={name}
          className="input tabular font-mono uppercase"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          pattern="#[0-9a-fA-F]{6}"
          maxLength={7}
          required
        />
      </div>
    </div>
  );
}
