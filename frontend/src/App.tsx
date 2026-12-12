import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { getPortalMode } from "@/lib/portal";
import { AppShell } from "@/components/layout/AppShell";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { AdminRegisterPage } from "@/features/auth/AdminRegisterPage";
import { LoginPage } from "@/features/auth/LoginPage";
import { ProtectedRoute } from "@/features/auth/ProtectedRoute";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { AuthBootstrap } from "@/features/auth/useAuth";
import { EventDetailPage } from "@/features/events/EventDetailPage";
import { EventsListPage } from "@/features/events/EventsListPage";
import { LandingPage } from "@/features/landing/LandingPage";
import { PublicEventDetailPage } from "@/features/public/PublicEventDetailPage";
import { PublicEventsPage } from "@/features/public/PublicEventsPage";
import { AdminVolunteersPage } from "@/features/volunteers/AdminVolunteersPage";
import { VolunteerTasksPage } from "@/features/volunteers/VolunteerTasksPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function NotFoundView() {
  return (
    <section
      aria-labelledby="not-found-heading"
      className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-6 py-20 text-center"
    >
      <p className="font-data text-xs font-medium tracking-wider text-[var(--accent)] uppercase">
        404 Not Found
      </p>
      <h1
        id="not-found-heading"
        className="mt-3 text-3xl font-semibold tracking-tight text-[var(--text-primary)]"
      >
        Page not found
      </h1>
      <p className="mt-3 max-w-md text-base text-[var(--text-secondary)]">
        The page you requested does not exist or may have been moved.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Back to home
        </Link>
        <Link
          to="/events"
          className="inline-flex items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Explore events
        </Link>
      </div>
    </section>
  );
}

export function AppRoutes({
  portalMode = getPortalMode(),
}: {
  portalMode?: ReturnType<typeof getPortalMode>;
}) {
  const isAdminOnly = portalMode === "admin";
  const isVolunteerOnly = portalMode === "volunteer";

  return (
    <Routes>
      {isAdminOnly ? (
        <Route path="/" element={<Navigate to="/admin/events" replace />} />
      ) : isVolunteerOnly ? (
        <Route path="/" element={<Navigate to="/volunteer/tasks" replace />} />
      ) : (
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/events" element={<PublicEventsPage />} />
          <Route
            path="/events/:eventId"
            element={<PublicEventDetailPage />}
          />
          <Route path="*" element={<NotFoundView />} />
        </Route>
      )}

      {!isAdminOnly && !isVolunteerOnly ? (
        <>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </>
      ) : null}

      {isAdminOnly ? (
        <>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin/register" element={<AdminRegisterPage />} />
        </>
      ) : null}

      {portalMode === "all" ? (
        <Route path="/admin/register" element={<AdminRegisterPage />} />
      ) : null}

      {isVolunteerOnly ? (
        <>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/volunteer/login" element={<LoginPage />} />
        </>
      ) : null}

      {portalMode === "all" || isAdminOnly ? (
        <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
          <Route element={<AppShell />}>
            <Route path="/admin/events" element={<EventsListPage />} />
            <Route
              path="/admin/events/:eventId"
              element={<EventDetailPage />}
            />
            <Route
              path="/admin/volunteers"
              element={<AdminVolunteersPage />}
            />
          </Route>
        </Route>
      ) : null}

      {portalMode === "all" || isVolunteerOnly ? (
        <Route element={<ProtectedRoute allowedRoles={["VOLUNTEER"]} />}>
          <Route element={<AppShell />}>
            <Route
              path="/volunteer/tasks"
              element={<VolunteerTasksPage />}
            />
          </Route>
        </Route>
      ) : null}

      {isVolunteerOnly ? (
        <>
          <Route path="/events" element={<Navigate to="/volunteer/tasks" replace />} />
          <Route path="*" element={<NotFoundView />} />
        </>
      ) : isAdminOnly ? (
        <>
          <Route element={<PublicLayout />}>
            <Route path="/events" element={<PublicEventsPage />} />
            <Route path="/events/:eventId" element={<PublicEventDetailPage />} />
          </Route>
          <Route path="*" element={<NotFoundView />} />
        </>
      ) : null}
    </Routes>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthBootstrap>
            <AppRoutes />
          </AuthBootstrap>
        </BrowserRouter>
        <Toaster position="bottom-right" richColors closeButton />
      </QueryClientProvider>
    </MotionConfig>
  );
}

export default App;
