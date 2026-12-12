import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import Lenis from "lenis";
import { Menu, X } from "lucide-react";
import { useAuthStore } from "@/features/auth/authStore";
import { useLogout } from "@/features/auth/useAuth";

export interface PublicLayoutProps {
  children?: ReactNode;
}

function BrandWordmark() {
  return (
    <span className="inline-flex items-center gap-2.5 text-[var(--text-primary)]">
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="2"
          y="2"
          width="20"
          height="20"
          rx="5"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M7 12.5L10.25 15.75L17 9"
          stroke="#1D4ED8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-base font-bold tracking-[-0.02em]">EventAble</span>
    </span>
  );
}

export function PublicLayout({ children }: PublicLayoutProps) {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const location = useLocation();

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion || typeof window === "undefined") {
      return;
    }

    let rafId = 0;
    let lenis: Lenis | null = null;

    try {
      lenis = new Lenis({
        duration: 1.05,
        smoothWheel: true,
      });

      const raf = (time: number) => {
        lenis?.raf(time);
        rafId = window.requestAnimationFrame(raf);
      };
      rafId = window.requestAnimationFrame(raf);
    } catch {
      // Fallback gracefully in environments without full browser animation APIs.
    }

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      lenis?.destroy();
    };
  }, []);

  useEffect(() => {
    if (!location.hash) return;
    const targetId = location.hash.slice(1);
    const target = document.getElementById(targetId);
    if (!target) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    target.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;

    if (mobileMenuOpen && !dialog.open) {
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    } else if (!mobileMenuOpen && dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [mobileMenuOpen]);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 h-16 border-b border-[var(--border-default)] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-6">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <BrandWordmark />
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-8 md:flex"
          >
            <Link
              to="/"
              className="text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              Home
            </Link>
            <Link
              to="/events"
              className="text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              Explore Events
            </Link>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <>
                <span className="text-sm font-medium text-[var(--text-secondary)]">
                  {user.full_name || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-md border border-[var(--border-default)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-muted)]"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-[40px] items-center justify-center rounded-md px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-[40px] items-center justify-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
                >
                  Create account
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[var(--border-default)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-muted)] md:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <dialog
        ref={mobileDialogRef}
        aria-label="Mobile navigation"
        onCancel={(event) => {
          event.preventDefault();
          closeMobileMenu();
        }}
        onClick={(event) => {
          if (event.target === mobileDialogRef.current) {
            closeMobileMenu();
          }
        }}
        className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-xs border-l border-[var(--border-default)] bg-[var(--bg-canvas)] p-0 text-[var(--text-primary)] shadow-xl overscroll-contain"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center justify-between border-b border-[var(--border-default)] px-6">
            <BrandWordmark />
            <button
              type="button"
              onClick={closeMobileMenu}
              aria-label="Close navigation menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <nav
            aria-label="Mobile"
            className="flex flex-1 flex-col gap-1 px-4 py-4"
          >
            <Link
              to="/"
              onClick={closeMobileMenu}
              className="flex min-h-[48px] items-center rounded-md px-3 text-base font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              Home
            </Link>
            <Link
              to="/events"
              onClick={closeMobileMenu}
              className="flex min-h-[48px] items-center rounded-md px-3 text-base font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              Explore Events
            </Link>
            <div className="my-3 border-t border-[var(--border-default)]" />
            <Link
              to="/login"
              onClick={closeMobileMenu}
              className="flex min-h-[48px] items-center rounded-md px-3 text-base font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              onClick={closeMobileMenu}
              className="mt-2 flex min-h-[48px] items-center justify-center rounded-md bg-[var(--accent)] px-4 text-base font-medium text-white hover:bg-[var(--accent-hover)]"
            >
              Create account
            </Link>
          </nav>
        </div>
      </dialog>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children ?? <Outlet />}
      </main>

      <footer className="border-t border-[var(--border-default)] bg-[var(--bg-subtle)]">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <Link to="/" className="inline-flex items-center">
                <BrandWordmark />
              </Link>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">
                Discover accessible concerts, conferences, and community events
                with verified facilities and instant directions.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 md:col-span-7">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Discover
                </h2>
                <ul className="mt-3 space-y-2.5 text-sm">
                  <li>
                    <Link
                      to="/"
                      className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Home
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/events"
                      className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Explore Events
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/login"
                      className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Sign in
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/register"
                      className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Create account
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Events
                </h2>
                <ul className="mt-3 space-y-2.5 text-sm">
                  <li>
                    <Link
                      to="/events?status=ONGOING"
                      className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Ongoing Events
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/events?status=UPCOMING"
                      className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Upcoming Events
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/events?status=PAST"
                      className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Past Events
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 border-t border-[var(--border-default)] pt-6 text-xs text-[var(--text-muted)]">
            EventAble. Inclusive event discovery for every attendee.
          </div>
        </div>
      </footer>
    </div>
  );
}
