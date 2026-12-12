import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { parseApiError } from "@/lib/errors";
import { getPortalMode } from "@/lib/portal";
import type { UserRole } from "@/lib/types";
import { getDefaultRouteForRole, useAuthStore } from "./authStore";
import { useLogin } from "./useAuth";

interface LocationState {
  from?: { pathname: string; search?: string };
  registered?: boolean;
  email?: string;
}

function isRoutePermittedForRole(pathname: string, role: UserRole): boolean {
  const mode = getPortalMode();
  if (mode === "admin") {
    return role === "ADMIN" && pathname.startsWith("/admin");
  }
  if (mode === "volunteer") {
    return role === "VOLUNTEER" && pathname.startsWith("/volunteer");
  }
  if (pathname.startsWith("/admin")) {
    return role === "ADMIN";
  }
  if (pathname.startsWith("/volunteer")) {
    return role === "VOLUNTEER";
  }
  if (pathname.startsWith("/events")) {
    return true;
  }
  return false;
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

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? null;

  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const isHydrating = useAuthStore((s) => s.isHydrating);

  const loginMutation = useLogin();

  const [email, setEmail] = useState(state?.email ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!isHydrating && user && token) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setFormError("Please enter both your email and password.");
      return;
    }

    try {
      const response = await loginMutation.mutateAsync({
        email: trimmedEmail,
        password,
      });

      const fromLocation = state?.from;
      const target =
        fromLocation?.pathname &&
        isRoutePermittedForRole(fromLocation.pathname, response.user.role)
          ? `${fromLocation.pathname}${fromLocation.search ?? ""}`
          : getDefaultRouteForRole(response.user.role);

      navigate(target, { replace: true });
    } catch (error) {
      setFormError(parseApiError(error).message);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12 text-[var(--text-primary)]">
      <div className="mb-6">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center rounded-md px-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <BrandWordmark />
        </Link>
      </div>

      <main
        id="main-content"
        className="w-full max-w-[420px] rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-8 shadow-sm"
      >
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
          Sign in to EventAble
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          Access your organizer or volunteer workspace.
        </p>

        {state?.registered && !formError ? (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-md border border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] px-3.5 py-2.5 text-sm text-[var(--status-pass-fg)]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Account created. Sign in with your new credentials.</span>
          </div>
        ) : null}

        {formError ? (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] px-3.5 py-2.5 text-sm text-[var(--status-fail-fg)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            autoFocus
            required
            placeholder="you@organization.org"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={loginMutation.isPending}
          />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-password"
              className="text-sm font-medium text-[var(--text-primary)]"
            >
              Password
              <span className="ml-0.5 text-[#b91c1c]" aria-hidden="true">
                *
              </span>
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={loginMutation.isPending}
                className="min-h-[44px] w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] py-2 pl-3 pr-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[var(--text-muted)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-md text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={loginMutation.isPending}
            className="mt-2 w-full"
          >
            Sign in
          </Button>
        </form>

        {getPortalMode() === "admin" ? (
          <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
            New organizer?{" "}
            <Link
              to="/admin/register"
              className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] hover:underline"
            >
              Create an organizer account
            </Link>
          </p>
        ) : getPortalMode() !== "volunteer" ? (
          <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
            New here?{" "}
            <Link
              to="/register"
              className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] hover:underline"
            >
              Create a user account
            </Link>
          </p>
        ) : (
          <p className="mt-6 text-center text-xs text-[var(--text-muted)]">
            Volunteer Portal: sign in with the credentials provided by your event organizer.
          </p>
        )}
      </main>
    </div>
  );
}
