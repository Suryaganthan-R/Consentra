import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/cn";

const control =
  "peer w-full rounded-control border border-line-strong bg-surface px-3 text-sm text-fg transition-colors duration-200 focus:border-accent-text disabled:opacity-60";
const floating =
  "pointer-events-none absolute left-3 top-1.5 origin-left text-xs text-muted transition-transform duration-200";

function Message({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) {
    return (
      <p id={id} role="alert" className="field-error mt-1.5 text-xs text-danger">
        {error}
      </p>
    );
  }
  return hint ? (
    <p id={id} className="mt-1.5 text-xs text-muted">
      {hint}
    </p>
  ) : null;
}

type FieldProps = { label: string; error?: string; hint?: string };

export function TextField({
  label,
  error,
  hint,
  className,
  ...props
}: ComponentProps<"input"> & FieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <div className="relative">
        <input
          id={id}
          placeholder=" "
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-msg` : undefined}
          className={cn(control, "h-13 pt-4", error && "border-danger")}
          {...props}
        />
        {/* Sits in the middle while empty and unfocused, then floats up. */}
        <label
          htmlFor={id}
          className={cn(
            floating,
            "peer-placeholder-shown:peer-not-focus:translate-y-2.5 peer-placeholder-shown:peer-not-focus:scale-[1.17]",
          )}
        >
          {label}
        </label>
      </div>
      <Message id={`${id}-msg`} error={error} hint={hint} />
    </div>
  );
}

export function SelectField({
  label,
  error,
  hint,
  className,
  children,
  ...props
}: ComponentProps<"select"> & FieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <div className="relative">
        <select
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-msg` : undefined}
          className={cn(control, "h-13 pt-4", error && "border-danger")}
          {...props}
        >
          {children}
        </select>
        <label htmlFor={id} className={floating}>
          {label}
        </label>
      </div>
      <Message id={`${id}-msg`} error={error} hint={hint} />
    </div>
  );
}
