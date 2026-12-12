import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui";
import type { UserRole } from "@/lib/types";
import { getDefaultRouteForRole, useAuthStore } from "./authStore";

export interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children?: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const user = useAuthStore((state) => state.user);
  const isHydrating = useAuthStore((state) => state.isHydrating);

  if (isHydrating) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F8FAFC] px-4 text-[var(--text-secondary)]"
      >
        <Loader2
          className="h-6 w-6 animate-spin text-[var(--accent)] motion-reduce:animate-none"
          aria-hidden="true"
        />
        <p className="text-sm font-medium">Loading workspace...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const fallbackRoute = getDefaultRouteForRole(user.role);

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12">
        <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--status-fail-bg)] text-[var(--status-fail-fg)]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            403 Access Denied
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Your account role ({user.role}) does not have permission to view this page.
          </p>
          <div className="mt-6 flex justify-center">
            <Button
              variant="primary"
              onClick={() => navigate(fallbackRoute, { replace: true })}
            >
              Return to workspace
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children ?? <Outlet />}</>;
}
