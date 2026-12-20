"use client";

import { ActionForm, SubmitButton } from "@/components/forms";
import { loginAction } from "./actions";

export function LoginForm() {
  return (
    <ActionForm action={loginAction} className="mt-4 grid gap-4">
      <label>
        <span className="label">Correo</span>
        <input name="email" type="email" autoComplete="email" className="input" required />
      </label>
      <label>
        <span className="label">Contraseña</span>
        <input name="password" type="password" autoComplete="current-password" className="input" required />
      </label>
      <SubmitButton className="btn btn-primary w-full" pendingLabel="Ingresando…">
        Ingresar
      </SubmitButton>
    </ActionForm>
  );
}
