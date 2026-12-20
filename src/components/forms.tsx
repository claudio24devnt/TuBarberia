"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

export type ActionState = { ok: boolean; error?: string; message?: string } | null;
export type FormAction = (prev: ActionState, data: FormData) => Promise<ActionState>;

/** Formulario con estado de envío y mensaje de error/éxito. */
export function ActionForm({
  action,
  children,
  className,
  onSuccess,
}: {
  action: FormAction;
  children: ReactNode;
  className?: string;
  onSuccess?: () => void;
}) {
  const [state, formAction] = useActionState(action, null);
  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  });
  useEffect(() => {
    if (state?.ok) onSuccessRef.current?.();
  }, [state]);
  return (
    <form action={formAction} className={className}>
      {children}
      {state?.error && (
        <p role="alert" className="animate-enter col-span-full text-sm text-danger">
          {state.error}
        </p>
      )}
      {state?.ok && state.message && (
        <p role="status" className="animate-enter col-span-full text-sm text-ok">
          {state.message}
        </p>
      )}
    </form>
  );
}

export function SubmitButton({ children, className = "btn btn-primary", pendingLabel }: { children: ReactNode; className?: string; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending ? (pendingLabel ?? "Guardando…") : children}
    </button>
  );
}
