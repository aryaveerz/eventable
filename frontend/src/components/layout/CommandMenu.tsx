import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Command } from "cmdk";
import {
  CalendarDays,
  ClipboardCheck,
  Globe,
  LogOut,
  Plus,
  Search,
} from "lucide-react";
import { useAuthStore } from "@/features/auth/authStore";
import { useLogout } from "@/features/auth/useAuth";
import type { EventWithStats } from "@/lib/types";

export interface CommandMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandMenu({ open, onOpenChange }: CommandMenuProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const logout = useLogout();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onOpenChange, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setSearch("");
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [open]);

  const cachedEvents = queryClient.getQueryData<EventWithStats[]>(["events"]);
  const eventsList = Array.isArray(cachedEvents) ? cachedEvents : [];

  const runAndClose = (action: () => void) => {
    onOpenChange(false);
    action();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Command menu"
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onOpenChange(false);
        }
      }}
      className="m-auto w-full max-w-lg rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-0 text-[var(--text-primary)] shadow-xl overscroll-contain"
    >
      <Command label="Command Menu" className="flex flex-col">
        <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          <Command.Input
            ref={inputRef}
            value={search}
            onValueChange={setSearch}
            placeholder="Type a command or jump to an event..."
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            ESC
          </button>
        </div>

        <Command.List className="max-h-80 overflow-y-auto p-2">
          <Command.Empty className="py-6 text-center text-sm text-[var(--text-muted)]">
            No matching commands or events.
          </Command.Empty>

          <Command.Group
            heading="Navigation"
            className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-[var(--text-muted)]"
          >
            {user?.role === "ADMIN" ? (
              <Command.Item
                value="Go to Events"
                onSelect={() => runAndClose(() => navigate("/admin/events"))}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--accent)]"
              >
                <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Go to Events</span>
              </Command.Item>
            ) : null}

            {user?.role === "VOLUNTEER" ? (
              <Command.Item
                value="Go to My Tasks"
                onSelect={() => runAndClose(() => navigate("/volunteer/tasks"))}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--accent)]"
              >
                <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Go to My Tasks</span>
              </Command.Item>
            ) : null}

            <Command.Item
              value="Go to Public Discovery"
              onSelect={() => runAndClose(() => navigate("/events"))}
              className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--accent)]"
            >
              <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Go to Public Discovery</span>
            </Command.Item>

            <Command.Item
              value="Sign out"
              onSelect={() => runAndClose(() => logout())}
              className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--accent)]"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </Command.Item>
          </Command.Group>

          {user?.role === "ADMIN" ? (
            <Command.Group
              heading="Actions"
              className="mt-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-[var(--text-muted)]"
            >
              <Command.Item
                value="Create New Event"
                onSelect={() => runAndClose(() => navigate("/admin/events?create=1"))}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--accent)]"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Create New Event</span>
              </Command.Item>
            </Command.Group>
          ) : null}

          {user?.role === "ADMIN" && eventsList.length > 0 ? (
            <Command.Group
              heading="Admin Events"
              className="mt-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-[var(--text-muted)]"
            >
              {eventsList.map((eventItem) => (
                <div key={eventItem.id}>
                  <Command.Item
                    value={`${eventItem.title} overview`}
                    onSelect={() =>
                      runAndClose(() => navigate(`/admin/events/${eventItem.id}`))
                    }
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--accent)]"
                  >
                    <span className="truncate">{eventItem.title}</span>
                    <span className="shrink-0 text-xs text-[var(--text-muted)]">
                      Overview
                    </span>
                  </Command.Item>
                  <Command.Item
                    value={`${eventItem.title} zones`}
                    onSelect={() =>
                      runAndClose(() =>
                        navigate(`/admin/events/${eventItem.id}?tab=zones`)
                      )
                    }
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--accent)]"
                  >
                    <span className="truncate">{eventItem.title}</span>
                    <span className="shrink-0 text-xs text-[var(--text-muted)]">
                      Zones
                    </span>
                  </Command.Item>
                  <Command.Item
                    value={`${eventItem.title} issues`}
                    onSelect={() =>
                      runAndClose(() =>
                        navigate(`/admin/events/${eventItem.id}?tab=issues`)
                      )
                    }
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--accent)]"
                  >
                    <span className="truncate">{eventItem.title}</span>
                    <span className="shrink-0 text-xs text-[var(--text-muted)]">
                      Issues
                    </span>
                  </Command.Item>
                  <Command.Item
                    value={`${eventItem.title} feedback ai`}
                    onSelect={() =>
                      runAndClose(() =>
                        navigate(`/admin/events/${eventItem.id}?tab=feedback`)
                      )
                    }
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--accent)]"
                  >
                    <span className="truncate">{eventItem.title}</span>
                    <span className="shrink-0 text-xs text-[var(--text-muted)]">
                      Feedback &amp; AI
                    </span>
                  </Command.Item>
                </div>
              ))}
            </Command.Group>
          ) : null}
        </Command.List>
      </Command>
    </dialog>
  );
}
