import { useEffect, useState, type FormEvent } from "react";
import { ExternalLink, MapPin, ShieldCheck, User } from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Drawer,
  Select,
  StatusPill,
  Textarea,
  type SelectOption,
  type StatusValue,
} from "@/components/ui";
import { formatRequirementType, PILLAR_META } from "@/lib/constants";
import { parseApiError } from "@/lib/errors";
import { formatDateTime } from "@/lib/formatters";
import type {
  AccessibilityPillar,
  IssueSeverity,
  IssueStatus,
  IssueWithDetails,
  RequirementCriticality,
  VerificationResult,
} from "@/lib/types";
import { useUpdateIssue } from "./useIssues";

export interface IssueDetailDrawerProps {
  issue: IssueWithDetails | null;
  eventId: string;
  open: boolean;
  onClose: () => void;
}

const STATUS_OPTIONS: SelectOption[] = [
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];

const SEVERITY_OPTIONS: SelectOption[] = [
  { value: "CRITICAL", label: "Critical" },
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
];

const VALID_CRITICALITIES = new Set<string>([
  "REQUIRED",
  "IMPORTANT",
  "RECOMMENDED",
]);

const VALID_VERIFICATION_RESULTS = new Set<string>([
  "PASS",
  "FAIL",
  "PARTIAL",
  "NOT_APPLICABLE",
]);

function isCriticality(value: string): value is RequirementCriticality {
  return VALID_CRITICALITIES.has(value);
}

function isVerificationResult(value: string): value is VerificationResult {
  return VALID_VERIFICATION_RESULTS.has(value);
}

export function IssueDetailDrawer({
  issue,
  eventId,
  open,
  onClose,
}: IssueDetailDrawerProps) {
  const updateIssue = useUpdateIssue(eventId);

  const [status, setStatus] = useState<IssueStatus>("OPEN");
  const [severity, setSeverity] = useState<IssueSeverity>("MEDIUM");
  const [description, setDescription] = useState("");
  const [descriptionError, setDescriptionError] = useState<string | undefined>(
    undefined
  );
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (issue) {
      setStatus(issue.status);
      setSeverity(issue.severity);
      setDescription(issue.description);
      setDescriptionError(undefined);
      setSubmitError(null);
    }
  }, [issue]);

  const isDirty =
    issue !== null &&
    (status !== issue.status ||
      severity !== issue.severity ||
      description !== issue.description);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!issue) return;

    const trimmed = description.trim();
    if (trimmed.length < 10) {
      setDescriptionError(
        "Description must be at least 10 characters."
      );
      return;
    }
    if (trimmed.length > 2000) {
      setDescriptionError(
        "Description must be 2000 characters or fewer."
      );
      return;
    }

    setDescriptionError(undefined);
    setSubmitError(null);

    try {
      await updateIssue.mutateAsync({
        issueId: issue.id,
        payload: {
          status,
          severity,
          description: trimmed,
        },
      });
      toast.success("Issue updated.");
      onClose();
    } catch (error) {
      setSubmitError(parseApiError(error).message);
    }
  };

  const pillarLabel = issue
    ? PILLAR_META[issue.requirement_pillar as AccessibilityPillar]?.label ??
      issue.requirement_pillar
    : "";

  const requirementTitle = issue
    ? formatRequirementType(issue.requirement_type)
    : "Issue Details";

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={requirementTitle}
      description={
        issue ? `${pillarLabel} in ${issue.zone_name}` : undefined
      }
      isDirty={isDirty && !updateIssue.isPending}
      onDirtyCloseAttempt={onClose}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={updateIssue.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="issue-edit-form"
            variant="primary"
            loading={updateIssue.isPending}
          >
            Save Changes
          </Button>
        </>
      }
    >
      {issue ? (
        <div className="space-y-6">
          <section
            aria-label="Source Verification Context"
            className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Source Verification Context
            </h3>

            <dl className="mt-3 space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <ShieldCheck
                    className="h-4 w-4 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <span>Requirement</span>
                </dt>
                <dd className="flex flex-wrap items-center gap-2 font-medium text-[var(--text-primary)]">
                  <span>
                    {pillarLabel}: {requirementTitle}
                  </span>
                  {isCriticality(issue.requirement_criticality) ? (
                    <StatusPill
                      status={issue.requirement_criticality as StatusValue}
                    />
                  ) : null}
                </dd>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <MapPin
                    className="h-4 w-4 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <span>Zone</span>
                </dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {issue.zone_name}{" "}
                  <span className="font-normal text-[var(--text-muted)]">
                    ({issue.zone_type})
                  </span>
                </dd>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <User
                    className="h-4 w-4 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <span>Verified By</span>
                </dt>
                <dd className="text-[var(--text-primary)]">
                  <span className="font-medium">
                    {issue.verified_by_name || "Volunteer"}
                  </span>{" "}
                  <span className="font-data text-xs text-[var(--text-muted)]">
                    ({formatDateTime(issue.verified_at)})
                  </span>
                </dd>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-[var(--text-secondary)]">Check Result</dt>
                <dd>
                  {isVerificationResult(issue.verification_result) ? (
                    <StatusPill
                      status={issue.verification_result as StatusValue}
                    />
                  ) : (
                    <span className="font-data text-xs font-medium text-[var(--text-primary)]">
                      {issue.verification_result}
                    </span>
                  )}
                </dd>
              </div>

              {issue.verification_notes ? (
                <div className="border-t border-[var(--border-default)] pt-2.5">
                  <dt className="text-xs font-medium text-[var(--text-secondary)]">
                    Field Observation Notes
                  </dt>
                  <dd className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
                    {issue.verification_notes}
                  </dd>
                </div>
              ) : null}

              {issue.verification_photo_url ? (
                <div className="pt-1">
                  <a
                    href={issue.verification_photo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    <span>View evidence photo</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              ) : null}
            </dl>
          </section>

          <form
            id="issue-edit-form"
            onSubmit={handleSubmit}
            className="space-y-4"
            noValidate
          >
            {submitError ? (
              <div
                role="alert"
                className="rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] px-3 py-2.5 text-sm text-[var(--status-fail-fg)]"
              >
                {submitError}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value as IssueStatus)}
                options={STATUS_OPTIONS}
                disabled={updateIssue.isPending}
              />

              <Select
                label="Severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as IssueSeverity)}
                options={SEVERITY_OPTIONS}
                disabled={updateIssue.isPending}
              />
            </div>

            <div>
              <Textarea
                label="Description / Remediation Note"
                required
                rows={5}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (descriptionError) {
                    setDescriptionError(undefined);
                  }
                }}
                error={descriptionError}
                helperText="Describe the accessibility issue and remediation plan (10 to 2000 characters)."
                disabled={updateIssue.isPending}
              />
              <div className="mt-1 flex justify-end">
                <span className="tabular-nums text-xs text-[var(--text-muted)]">
                  {description.trim().length} / 2000
                </span>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </Drawer>
  );
}
