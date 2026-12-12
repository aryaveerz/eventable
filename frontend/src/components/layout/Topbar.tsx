import { Menu, Search } from "lucide-react";
import { Breadcrumbs } from "./Breadcrumbs";

export interface TopbarProps {
  onOpenMobileMenu: () => void;
  onOpenCommandMenu: () => void;
}

function getShortcutLabel(): string {
  if (typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform)) {
    return "Cmd+K";
  }
  return "Ctrl+K";
}

export function Topbar({ onOpenMobileMenu, onOpenCommandMenu }: TopbarProps) {
  const shortcutLabel = getShortcutLabel();

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
      <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-muted)] md:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <Breadcrumbs />
        </div>

        <button
          type="button"
          onClick={onOpenCommandMenu}
          aria-label="Open command menu"
          className="inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-sm text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
        >
          <Search className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
          <span className="hidden sm:inline">Search / Jump</span>
          <kbd className="rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--text-muted)]">
            {shortcutLabel}
          </kbd>
        </button>
      </div>
    </header>
  );
}
