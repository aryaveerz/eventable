import { forwardRef, useId, type SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  options?: ReadonlyArray<SelectOption>;
  placeholder?: string;
  containerClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      id,
      label,
      helperText,
      error,
      options,
      placeholder,
      required,
      className = "",
      containerClassName = "",
      "aria-describedby": ariaDescribedBy,
      children,
      ...props
    },
    ref,
  ) {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const helperId = helperText ? `${selectId}-helper` : undefined;
    const errorId = error ? `${selectId}-error` : undefined;

    const describedBy =
      [ariaDescribedBy, errorId, helperId].filter(Boolean).join(" ") ||
      undefined;

    const borderClass = error
      ? "border-[#b91c1c] focus-visible:outline-[#b91c1c]"
      : "border-[var(--border-strong)]";

    return (
      <div className={`flex flex-col gap-1.5 ${containerClassName}`.trim()}>
        {label ? (
          <label
            htmlFor={selectId}
            className="text-sm font-medium text-[var(--text-primary)]"
          >
            {label}
            {required ? (
              <span className="ml-0.5 text-[#b91c1c]" aria-hidden="true">
                *
              </span>
            ) : null}
          </label>
        ) : null}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            required={required}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={describedBy}
            className={`min-h-[44px] w-full appearance-none rounded-md border bg-[var(--bg-canvas)] py-2 pl-3 pr-9 text-sm text-[var(--text-primary)] disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[var(--text-muted)] ${borderClass} ${className}`.trim()}
            {...props}
          >
            {placeholder ? (
              <option value="" disabled={required}>
                {placeholder}
              </option>
            ) : null}
            {options
              ? options.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                  >
                    {opt.label}
                  </option>
                ))
              : children}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
        </div>
        {helperText && !error ? (
          <p id={helperId} className="text-xs text-[var(--text-muted)]">
            {helperText}
          </p>
        ) : null}
        {error ? (
          <p id={errorId} role="alert" className="text-xs font-medium text-[#b91c1c]">
            {error}
          </p>
        ) : null}
      </div>
    );
  },
);
