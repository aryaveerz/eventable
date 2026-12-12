import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { parseApiError } from "@/lib/errors";
import { getDefaultRouteForRole, useAuthStore } from "./authStore";
import { useLogin, useRegister } from "./useAuth";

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

export function RegisterPage() {
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const isHydrating = useAuthStore((s) => s.isHydrating);

  const registerMutation = useRegister();
  const loginMutation = useLogin();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!isHydrating && user && token) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  const isSubmitting = registerMutation.isPending || loginMutation.isPending;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();

    if (!trimmedEmail) {
      setFormError("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setFormError("Password must be at least 8 characters long.");
      return;
    }

    try {
      await registerMutation.mutateAsync({
        email: trimmedEmail,
        password,
        full_name: trimmedName || null,
        role: "PUBLIC",
      });
    } catch (error) {
      setFormError(parseApiError(error).message);
      return;
    }

    try {
      const loginResponse = await loginMutation.mutateAsync({
        email: trimmedEmail,
        password,
      });
      navigate(getDefaultRouteForRole(loginResponse.user.role), { replace: true });
    } catch {
      navigate("/login", {
        replace: true,
        state: { registered: true, email: trimmedEmail },
      });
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
          Create a user account
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          Sign up to explore accessible events and submit reviews after attending.
        </p>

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
            label="Full name"
            type="text"
            maxLength={200}
            autoComplete="name"
            autoFocus
            placeholder="Alex Morgan"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            disabled={isSubmitting}
          />

          <Input
            label="Email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@organization.org"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={isSubmitting}
          />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="register-password"
              className="text-sm font-medium text-[var(--text-primary)]"
            >
              Password
              <span className="ml-0.5 text-[#b91c1c]" aria-hidden="true">
                *
              </span>
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                placeholder="At least 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
                aria-describedby="register-password-helper"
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
            <p id="register-password-helper" className="text-xs text-[var(--text-muted)]">
              Minimum 8 characters with uppercase, lowercase, and a number.
            </p>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={isSubmitting}
            className="mt-2 w-full"
          >
            Create user account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </main>
    </div>
  );
}
