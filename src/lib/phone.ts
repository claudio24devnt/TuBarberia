/** Normaliza teléfonos chilenos a formato E.164 (+569XXXXXXXX). Devuelve null si no es válido. */
export function normalizePhone(input: string): string | null {
  const raw = input.trim();
  const digits = raw.replace(/\D/g, "");
  let e164: string;
  if (raw.startsWith("+")) e164 = "+" + digits;
  else if (digits.length === 9 && digits.startsWith("9")) e164 = "+56" + digits;
  else if (digits.length === 11 && digits.startsWith("56")) e164 = "+" + digits;
  else if (digits.length === 8) e164 = "+569" + digits;
  else return null;
  return /^\+\d{10,15}$/.test(e164) ? e164 : null;
}
