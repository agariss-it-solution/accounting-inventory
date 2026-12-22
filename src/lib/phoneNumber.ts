export function normalizePhoneNumber(value: unknown): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  const localDigits = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  return localDigits.slice(0, 10);
}

export function isValidOptionalPhoneNumber(value: string): boolean {
  return value.length === 0 || /^\d{10}$/.test(value);
}
