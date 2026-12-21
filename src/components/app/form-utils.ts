import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import type { Result } from "@/lib/result";

/** Shows a failed server result next to its fields, or as a toast. */
export function showFailure<T extends FieldValues>(
  result: Extract<Result<unknown>, { ok: false }>,
  setError: UseFormSetError<T>,
) {
  for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
    setError(field as Path<T>, { message: messages[0] });
  }
  toast.error(result.message);
}
