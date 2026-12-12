import { useEffect, useRef } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  CalendarDays,
  ClipboardCheck,
  Globe,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { useAuthStore } from "@/features/auth/authStore";
import { useLogout } from "@/features/auth/useAuth";
import { getPortalMode } from "@/lib/portal";
import type { UserRole } from "@/lib/types";

export interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

function getNavItems(role: UserRole | undefined): NavItem[] {
  const mode = getPortalMode();
  if (role === "ADMIN") {
    return [
      { label: "Events", to: "/admin/events", icon: CalendarDays },
      { label: "Volunteers", to: "/admin/volunteers", icon: Users },
      ...(mode === "all" ? [{ label: "Public View", to: "/events", icon: Globe }] : []),
    ];
  }
  if (role === "VOLUNTEER") {
    return [
      { label: "My Tasks", to: "/volunteer/tasks", icon: ClipboardCheck },
      ...(mode === "all" ? [{ label: "Public View", to: "/events", icon: Globe }] : []),
    ];
  }
  return [{ label: "Public View", to: "/events", icon: Globe }];
}

function getInitials(fullName: string | null | undefined, email: string | undefined): string {
  const source = fullName?.trim() || email?.trim() || "U";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function BrandMark({ showLabel }: { showLabel: boolean }) {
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
      {showLabel ? (
        <span className="text-base font-bold tracking-[-0.02em]">EventAble</span>
      ) : null}
    </span>
  );
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const user = useAuthStore((state) => state.user);
  const logout = useLogout();
  const mobileDialogRef = useRef<HTMLDialogElement>(null);

  const navItems = getNavItems(user?.role);
  const initials = getInitials(user?.full_name, user?.email);
  const displayName = user?.full_name?.trim() || user?.email || "User";

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;

    if (mobileOpen && !dialog.open) {
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    } else if (!mobileOpen && dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [mobileOpen]);

  const roleBadgeVariant =
    user?.role === "ADMIN" ? "accent" : user?.role === "VOLUNTEER" ? "info" : "neutral";

  return (
    <>
      <aside
        aria-label="Workspace sidebar"
        className={`hidden md:flex md:flex-col sticky top-0 h-screen shrink-0 border-r border-[#E2E8F0] bg-[#F8FAFC] transition-[width] duration-150 ${
          collapsed ? "w-[64px]" : "w-[220px]"
        }`}
      >
        <div
          className={`flex h-14 items-center border-b border-[#E2E8F0] ${
            collapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          {!collapsed ? (
            <Link
              to="/"
              className="inline-flex min-h-[36px] items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <BrandMark showLabel />
            </Link>
          ) : null}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav aria-label="Primary workspace" className="flex-1 space-y-1 p-2.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex min-h-[40px] items-center rounded-md px-2.5 py-2 text-sm font-medium transition-colors ${
                    collapsed ? "justify-center" : "gap-2.5"
                  } ${
                    isActive
                      ? "bg-[var(--accent-subtle)] text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[#E2E8F0] p-2.5">
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              <div
                title={`${displayName} (${user?.role ?? "PUBLIC"})`}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-subtle)] text-xs font-semibold text-[var(--accent)]"
              >
                {initials}
              </div>
              <button
                type="button"
                onClick={logout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 px-1">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-subtle)] text-xs font-semibold text-[var(--accent)]">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {displayName}
                  </p>
                  {user?.role ? (
                    <Badge variant={roleBadgeVariant} size="sm" className="mt-0.5">
                      {user.role}
                    </Badge>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="flex min-h-[38px] w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      <dialog
        ref={mobileDialogRef}
        aria-label="Workspace navigation"
        onCancel={(event) => {
          event.preventDefault();
          onCloseMobile();
        }}
        onClick={(event) => {
          if (event.target === mobileDialogRef.current) {
            onCloseMobile();
          }
        }}
        className="m-0 mr-auto h-dvh max-h-dvh w-full max-w-xs border-r border-[#E2E8F0] bg-[#F8FAFC] p-0 text-[var(--text-primary)] shadow-xl overscroll-contain md:hidden"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-14 items-center justify-between border-b border-[#E2E8F0] px-4">
            <Link
              to="/"
              onClick={onCloseMobile}
              className="inline-flex min-h-[44px] items-center rounded-md"
            >
              <BrandMark showLabel />
            </Link>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mobile workspace" className="flex-1 space-y-1 p-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onCloseMobile}
                  className={({ isActive }) =>
                    `flex min-h-[48px] items-center gap-3 rounded-md px-3 text-base font-medium transition-colors ${
                      isActive
                        ? "bg-[var(--accent-subtle)] text-[var(--accent)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                    }`
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="border-t border-[#E2E8F0] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-subtle)] text-xs font-semibold text-[var(--accent)]">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                  {displayName}
                </p>
                {user?.role ? (
                  <Badge variant={roleBadgeVariant} size="sm" className="mt-0.5">
                    {user.role}
                  </Badge>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                logout();
              }}
              className="mt-3 flex min-h-[48px] w-full items-center gap-2.5 rounded-md px-3 text-base font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
