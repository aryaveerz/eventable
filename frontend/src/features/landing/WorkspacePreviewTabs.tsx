import { useState } from "react";
import { StatusPill, Tabs, type TabItem } from "@/components/ui";

export function WorkspacePreviewTabs() {
  const [activeTab, setActiveTab] = useState("admin");

  const items: TabItem[] = [
    {
      id: "admin",
      label: "Admin Workspace",
      content: (
        <div className="grid grid-cols-1 gap-8 rounded-lg border border-[var(--border-default)] bg-white p-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">
              Coordinate venue readiness from one control room
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Organizers manage the full event lifecycle before, during, and
              after doors open.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-[var(--text-secondary)]">
              <li>Events list with draft and published status controls</li>
              <li>Nested zone tree from venue down to individual rooms</li>
              <li>Requirement builder across all 4 pillars and 22 check types</li>
              <li>Severity-ranked issue triage from volunteer reports</li>
              <li>AI feedback categorization and pillar insight summaries</li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
              <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Issue Triage Queue
                </span>
                <StatusPill status="OPEN" label="2 Open" />
              </div>
              <div className="mt-3 space-y-2.5">
                <div className="flex items-center justify-between rounded border border-[var(--border-default)] bg-white px-3 py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">
                      West Entrance Ramp Clearance
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Venue Access · Reported by Field Volunteer
                    </p>
                  </div>
                  <StatusPill status="CRITICAL" />
                </div>
                <div className="flex items-center justify-between rounded border border-[var(--border-default)] bg-white px-3 py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">
                      Braille Room Numbering Missing
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Communication · Hall B Corridor
                    </p>
                  </div>
                  <StatusPill status="HIGH" />
                </div>
              </div>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "volunteer",
      label: "Volunteer Mobile Queue",
      content: (
        <div className="grid grid-cols-1 gap-8 rounded-lg border border-[var(--border-default)] bg-white p-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">
              Fast on-site verification built for phones
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Volunteers see only their assigned zones and submit structured
              outcomes with optional notes.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-[var(--text-secondary)]">
              <li>Focused queue grouped by ASSIGNED and IN_PROGRESS tasks</li>
              <li>Clear zone path and requirement target criteria</li>
              <li>Four tactile verification outcomes: PASS, PARTIAL, FAIL, N/A</li>
              <li>Automatic issue creation whenever FAIL or PARTIAL is logged</li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="mx-auto max-w-sm rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Task Queue
                </span>
                <StatusPill status="IN_PROGRESS" />
              </div>
              <div className="mt-3 rounded-md border border-[var(--border-default)] bg-white p-4">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Wheelchair Spaces
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Main Auditorium / Section A Row 1
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <span className="inline-flex min-h-[40px] items-center justify-center rounded border border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] px-3 text-xs font-semibold text-[var(--status-pass-fg)]">
                    PASS
                  </span>
                  <span className="inline-flex min-h-[40px] items-center justify-center rounded border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 text-xs font-semibold text-[var(--status-warn-fg)]">
                    PARTIAL
                  </span>
                  <span className="inline-flex min-h-[40px] items-center justify-center rounded border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] px-3 text-xs font-semibold text-[var(--status-fail-fg)]">
                    FAIL
                  </span>
                  <span className="inline-flex min-h-[40px] items-center justify-center rounded border border-[var(--status-neutral-border)] bg-[var(--status-neutral-bg)] px-3 text-xs font-semibold text-[var(--status-neutral-fg)]">
                    N/A
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "public",
      label: "Public Attendee View",
      content: (
        <div className="grid grid-cols-1 gap-8 rounded-lg border border-[var(--border-default)] bg-white p-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">
              Honest readiness data before attendees travel
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Published events expose verified checklist completion and zone
              status without requiring a login.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-[var(--text-secondary)]">
              <li>Overall checklist completion percentage and verified counts</li>
              <li>Per-pillar breakdown bars for Venue, Communication, Seating, and Facilities</li>
              <li>Caution banner whenever any check reports an open failure</li>
              <li>Anonymous attendee feedback form tied directly to the event</li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  Checklist completion
                </span>
                <span className="font-data text-sm font-semibold text-[var(--accent)]">
                  84% (16/19 verified)
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-default)]">
                <div className="h-full w-[84%] bg-[var(--accent)]" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded border border-[var(--border-default)] bg-white p-3">
                  <p className="text-[var(--text-muted)]">Venue Access</p>
                  <p className="font-data mt-1 font-semibold text-[var(--text-primary)]">
                    100% verified
                  </p>
                </div>
                <div className="rounded border border-[var(--border-default)] bg-white p-3">
                  <p className="text-[var(--text-muted)]">Communication</p>
                  <p className="font-data mt-1 font-semibold text-[var(--text-primary)]">
                    80% verified
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ),
    },
  ];

  return (
    <section className="defer-section border-t border-[var(--border-default)] py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-3xl">
            Three connected workspaces.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            Every role works from the same underlying checklist and zone model.
          </p>
        </div>

        <Tabs
          items={items}
          activeId={activeTab}
          onChange={setActiveTab}
          ariaLabel="Workspace previews"
          className="mt-8"
        />
      </div>
    </section>
  );
}
