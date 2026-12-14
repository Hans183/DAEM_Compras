const QUERY_TIMEOUT_MS = 20_000;
const UPLOAD_TIMEOUT_MS = 120_000;

const READ_MESSAGE = "El servidor tardó demasiado. Inténtalo de nuevo.";
const WRITE_MESSAGE = "No se pudo confirmar el guardado a tiempo. Revisa si quedó guardado antes de reintentar.";

export function timeoutFor(body: unknown): number {
  const hasFile = body instanceof FormData && Array.from(body.values()).some((value) => value instanceof Blob);
  return hasFile ? UPLOAD_TIMEOUT_MS : QUERY_TIMEOUT_MS;
}

/** PocketBase envuelve el error de fetch en `originalError`. */
export function isTimeout(error: unknown): boolean {
  const name = (value: unknown) => (value as { name?: string } | null | undefined)?.name;
  const original = (error as { originalError?: unknown } | null | undefined)?.originalError;
  return name(error) === "TimeoutError" || name(original) === "TimeoutError";
}

export function timeoutMessage(error: unknown, opts: { write?: boolean } = {}): string | null {
  if (!isTimeout(error)) return null;
  return opts.write ? WRITE_MESSAGE : READ_MESSAGE;
}

export function getErrorMessage(error: unknown, fallback: string, opts: { write?: boolean } = {}): string {
  return timeoutMessage(error, opts) ?? ((error as { message?: string } | null | undefined)?.message || fallback);
}
