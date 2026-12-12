import { forwardRef, useId, type TextareaHTMLAttributes } from "react";

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
  containerClassName?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    {
      id,
      label,
      helperText,
      error,
      required,
      rows = 4,
      className = "",
      containerClassName = "",
      "aria-describedby": ariaDescribedBy,
      ...props
    },
    ref,
  ) {
    const generatedId = useId();
    const textareaId = id ?? generatedId;
    const helperId = helperText ? `${textareaId}-helper` : undefined;
    const errorId = error ? `${textareaId}-error` : undefined;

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
            htmlFor={textareaId}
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
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          required={required}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={`min-h-[96px] w-full resize-y rounded-md border bg-[var(--bg-canvas)] px-3 py-2 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[var(--text-muted)] ${borderClass} ${className}`.trim()}
          {...props}
        />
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
