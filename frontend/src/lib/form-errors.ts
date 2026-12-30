import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "@/api/client";

/** Taruh pesan salah dari server di isian yang cocok. Sisanya dikembalikan untuk tampil di atas formulir. */
export function applyServerErrors<T extends FieldValues>(
  error: Error,
  setError: UseFormSetError<T>,
  names: readonly string[],
): string | null {
  const fields = error instanceof ApiError ? Object.entries(error.fields) : [];
  const known = fields.filter(([name]) => names.includes(name));
  known.forEach(([name, message], index) =>
    setError(name as Path<T>, { message }, { shouldFocus: index === 0 }),
  );
  return known.length ? null : error.message;
}
