import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  isDirty?: boolean;
  onDirtyCloseAttempt?: () => void;
  closeOnBackdropClick?: boolean;
  className?: string;
}

function supportsClosedBy(): boolean {
  return (
    typeof HTMLDialogElement !== "undefined" &&
    "closedBy" in HTMLDialogElement.prototype
  );
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  isDirty = false,
  onDirtyCloseAttempt,
  closeOnBackdropClick = true,
  className = "",
}: DrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (supportsClosedBy()) {
      dialog.setAttribute(
        "closedby",
        closeOnBackdropClick && !isDirty ? "any" : "closerequest"
      );
    }

    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [open, closeOnBackdropClick, isDirty]);

  const requestClose = () => {
    if (isDirty) {
      onDirtyCloseAttempt?.();
      return;
    }
    onClose();
  };

  const handleCancel = (event: React.SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    requestClose();
  };

  const handleClick = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (!closeOnBackdropClick || supportsClosedBy()) return;
    const dialog = dialogRef.current;
    if (!dialog || event.target !== dialog) return;

    const rect = dialog.getBoundingClientRect();
    const isOutside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;

    if (isOutside || rect.width === 0) {
      requestClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={handleCancel}
      onClick={handleClick}
      className={[
        "m-0 ml-auto h-dvh max-h-dvh w-full max-w-full border-l border-[var(--border-default)] bg-[var(--bg-canvas)] p-0 text-[var(--text-primary)] shadow-xl overscroll-contain transition-transform duration-200 ease-out motion-reduce:transition-none sm:max-w-lg",
        open ? "translate-x-0" : "translate-x-full",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-default)] px-6 py-4">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-lg font-semibold leading-6 text-[var(--text-primary)]"
            >
              {title}
            </h2>
            {description ? (
              <p
                id={descriptionId}
                className="mt-1 text-sm text-[var(--text-secondary)]"
              >
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close drawer"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">{children}</div>

        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border-default)] bg-[var(--bg-subtle)] px-6 py-3">
            {footer}
          </div>
        ) : null}
      </div>
    </dialog>
  );
}
