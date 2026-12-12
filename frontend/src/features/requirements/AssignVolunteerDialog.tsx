import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, Search, UserCheck } from "lucide-react";
import { Button, Dialog, EmptyState, Input, Skeleton } from "@/components/ui";
import { parseApiError } from "@/lib/errors";
import { useAssignRequirement, useOrgVolunteers } from "./useRequirements";

export interface AssignVolunteerDialogProps {
  open: boolean;
  onClose: () => void;
  requirementId: string | null;
  eventId: string;
  requirementLabel?: string;
}

export function AssignVolunteerDialog({
  open,
  onClose,
  requirementId,
  eventId,
  requirementLabel,
}: AssignVolunteerDialogProps) {
  const [search, setSearch] = useState("");
  const [selectedVolunteerId, setSelectedVolunteerId] = useState<string | null>(
    null,
  );
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    data: volunteers = [],
    isLoading,
    error: loadError,
  } = useOrgVolunteers(open);

  const assignMutation = useAssignRequirement(eventId);

  useEffect(() => {
    if (open) {
      setSearch("");
      setSelectedVolunteerId(null);
      setSubmitError(null);
    }
  }, [open, requirementId]);

  const filteredVolunteers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return volunteers;
    return volunteers.filter((v) => {
      const name = (v.full_name ?? "").toLowerCase();
      const email = v.email.toLowerCase();
      return name.includes(query) || email.includes(query);
    });
  }, [search, volunteers]);

  const handleAssign = async () => {
    if (!requirementId || !selectedVolunteerId) return;
    setSubmitError(null);
    try {
      await assignMutation.mutateAsync({
        requirementId,
        volunteerId: selectedVolunteerId,
      });
      toast.success("Volunteer assigned to requirement.");
      onClose();
    } catch (err) {
      setSubmitError(parseApiError(err).message);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Assign Volunteer"
      description={
        requirementLabel
          ? `Select an organization volunteer to verify: ${requirementLabel}`
          : "Select an organization volunteer to verify this requirement."
      }
      size="md"
      isDirty={assignMutation.isPending}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={assignMutation.isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            loading={assignMutation.isPending}
            disabled={!selectedVolunteerId || !requirementId}
            onClick={() => void handleAssign()}
          >
            Assign Volunteer
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {submitError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-3 text-sm text-[var(--status-fail-fg)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        ) : null}

        {loadError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-3 text-sm text-[var(--status-fail-fg)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{parseApiError(loadError).message}</span>
          </div>
        ) : null}

        {isLoading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : volunteers.length === 0 ? (
          <EmptyState
            icon={UserCheck}
            title="No volunteers registered"
            description="No volunteers are registered in your organization yet. Share your organization ID so volunteers can register."
          />
        ) : (
          <>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <Input
                aria-label="Search volunteers by name or email"
                placeholder="Search volunteers by name or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            {filteredVolunteers.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                No volunteers match "{search}".
              </p>
            ) : (
              <div
                role="radiogroup"
                aria-label="Organization volunteers"
                className="flex max-h-64 flex-col gap-2 overflow-y-auto pr-1"
              >
                {filteredVolunteers.map((volunteer) => {
                  const isSelected = selectedVolunteerId === volunteer.id;
                  const displayName = volunteer.full_name || volunteer.email;
                  return (
                    <button
                      key={volunteer.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelectedVolunteerId(volunteer.id)}
                      className={[
                        "flex min-h-[52px] w-full items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 text-left transition-colors",
                        isSelected
                          ? "border-2 border-[var(--accent)] bg-[var(--accent-subtle)]"
                          : "border-[var(--border-default)] bg-white hover:bg-[var(--bg-subtle)]",
                      ].join(" ")}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {displayName}
                        </div>
                        <div className="truncate text-xs text-[var(--text-secondary)]">
                          {volunteer.email}
                        </div>
                      </div>
                      <span
                        className={[
                          "h-4 w-4 shrink-0 rounded-full border",
                          isSelected
                            ? "border-[5px] border-[var(--accent)] bg-white"
                            : "border-[var(--border-strong)] bg-white",
                        ].join(" ")}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
