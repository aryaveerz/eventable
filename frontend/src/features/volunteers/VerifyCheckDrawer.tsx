import { useEffect, useRef, useState, type ComponentType, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  MinusCircle,
  XCircle,
} from "lucide-react";
import {
  Badge,
  Button,
  Drawer,
  Input,
  StatusPill,
  Textarea,
} from "@/components/ui";
import { useAuthStore } from "@/features/auth/authStore";
import { formatRequirementType } from "@/lib/constants";
import { parseApiError } from "@/lib/errors";
import { formatDateTime, formatTargetValue } from "@/lib/formatters";
import type {
  AssignmentWithDetails,
  VerificationResponse,
  VerificationResult,
} from "@/lib/types";
import { useSubmitVerification } from "./useVolunteer";

export interface VerifyCheckDrawerProps {
  open: boolean;
  onClose: () => void;
  assignment: AssignmentWithDetails | null;
}

interface DraftPayload {
  result: VerificationResult | null;
  notes: string;
  photo_url: string;
}

interface ResultOption {
  value: VerificationResult;
  label: string;
  description: string;
  Icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  activeClass: string;
}

const RESULT_OPTIONS: ResultOption[] = [
  {
    value: "PASS",
    label: "PASS",
    description: "Meets the requirement completely.",
    Icon: CheckCircle2,
    activeClass:
      "border-2 border-[var(--status-pass-fg)] bg-[var(--status-pass-bg)] text-[var(--status-pass-fg)]",
  },
  {
    value: "PARTIAL",
    label: "PARTIAL",
    description: "Partially met; creates a tracked issue.",
    Icon: AlertTriangle,
    activeClass:
      "border-2 border-[var(--status-warn-fg)] bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)]",
  },
  {
    value: "FAIL",
    label: "FAIL",
    description: "Not met; creates a tracked issue.",
    Icon: XCircle,
    activeClass:
      "border-2 border-[var(--status-fail-fg)] bg-[var(--status-fail-bg)] text-[var(--status-fail-fg)]",
  },
  {
    value: "NOT_APPLICABLE",
    label: "NOT APPLICABLE",
    description: "Does not apply to this zone.",
    Icon: MinusCircle,
    activeClass:
      "border-2 border-[var(--status-neutral-fg)] bg-[var(--status-neutral-bg)] text-[var(--status-neutral-fg)]",
  },
];

function getSessionDraftKey(userId: string | undefined, assignmentId: string): string {
  return `eventable_draft:${userId ?? "anon"}:${assignmentId}`;
}

function readSessionDraft(key: string): DraftPayload | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DraftPayload>;
    if (!parsed || typeof parsed !== "object") return null;
    const validResults: VerificationResult[] = [
      "PASS",
      "FAIL",
      "PARTIAL",
      "NOT_APPLICABLE",
    ];
    const result =
      typeof parsed.result === "string" &&
      validResults.includes(parsed.result as VerificationResult)
        ? (parsed.result as VerificationResult)
        : null;
    return {
      result,
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
      photo_url: typeof parsed.photo_url === "string" ? parsed.photo_url : "",
    };
  } catch {
    return null;
  }
}

function writeSessionDraft(key: string, payload: DraftPayload): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

function removeSessionDraft(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage access errors.
  }
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function VerifyCheckDrawer({
  open,
  onClose,
  assignment,
}: VerifyCheckDrawerProps) {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const submitMutation = useSubmitVerification();
  const submittingLockRef = useRef(false);

  const [selectedResult, setSelectedResult] =
    useState<VerificationResult | null>(null);
  const [notes, setNotes] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [notesError, setNotesError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<VerificationResponse | null>(null);

  const draftKey = assignment
    ? getSessionDraftKey(user?.id, assignment.id)
    : null;

  useEffect(() => {
    if (!open || !assignment || !draftKey) return;

    setSubmitAttempted(false);
    setNotesError(null);
    setPhotoError(null);
    setApiError(null);
    setReceipt(null);
    submittingLockRef.current = false;

    const saved = readSessionDraft(draftKey);
    if (saved) {
      setSelectedResult(saved.result);
      setNotes(saved.notes);
      setPhotoUrl(saved.photo_url);
    } else {
      setSelectedResult(null);
      setNotes("");
      setPhotoUrl("");
    }
  }, [open, assignment, draftKey]);

  useEffect(() => {
    if (!open || !draftKey || receipt) return;
    if (selectedResult === null && notes === "" && photoUrl === "") return;
    writeSessionDraft(draftKey, {
      result: selectedResult,
      notes,
      photo_url: photoUrl,
    });
  }, [open, draftKey, receipt, selectedResult, notes, photoUrl]);

  const requiresNotes =
    selectedResult === "FAIL" || selectedResult === "PARTIAL";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!assignment || !draftKey) return;
    if (submittingLockRef.current || submitMutation.isPending) return;

    setSubmitAttempted(true);
    setNotesError(null);
    setPhotoError(null);
    setApiError(null);

    if (!selectedResult) {
      return;
    }

    const trimmedNotes = notes.trim();
    if (
      (selectedResult === "FAIL" || selectedResult === "PARTIAL") &&
      trimmedNotes.length < 10
    ) {
      setNotesError(
        "Please enter at least 10 characters describing what you observed for FAIL or PARTIAL.",
      );
      return;
    }

    const trimmedPhoto = photoUrl.trim();
    if (trimmedPhoto && !isValidHttpUrl(trimmedPhoto)) {
      setPhotoError("Please enter a valid http:// or https:// photo URL.");
      return;
    }

    submittingLockRef.current = true;
    try {
      const response = await submitMutation.mutateAsync({
        assignmentId: assignment.id,
        payload: {
          result: selectedResult,
          notes: trimmedNotes ? trimmedNotes : null,
          photo_url: trimmedPhoto ? trimmedPhoto : null,
        },
      });
      removeSessionDraft(draftKey);
      setReceipt(response);
    } catch (err) {
      const parsed = parseApiError(err);
      setApiError(parsed.message);
      if (parsed.status === 400 || parsed.status === 403) {
        void queryClient.invalidateQueries({ queryKey: ["volunteer-tasks"] });
      }
    } finally {
      submittingLockRef.current = false;
    }
  };

  const title = assignment
    ? formatRequirementType(assignment.requirement_type)
    : "Submit Verification";

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={receipt ? "Verification Confirmed" : title}
      description={
        receipt
          ? "Your field check has been recorded."
          : "Record your on-site accessibility observation."
      }
      isDirty={submitMutation.isPending}
      footer={
        receipt ? (
          <Button type="button" size="lg" onClick={onClose} className="w-full sm:w-auto">
            Done
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              disabled={submitMutation.isPending}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="verify-check-form"
              size="lg"
              loading={submitMutation.isPending}
              disabled={submitMutation.isPending}
            >
              Submit Check
            </Button>
          </>
        )
      }
    >
      {!assignment ? null : receipt ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3 rounded-lg border border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] p-4 text-[var(--status-pass-fg)]">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold">
                Check submitted for {formatRequirementType(assignment.requirement_type)}
              </p>
              <p className="font-data text-xs">
                Recorded at {formatDateTime(receipt.verified_at)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md border border-[var(--border-default)] bg-white px-4 py-3">
            <span className="text-sm font-medium text-[#334155]">Result</span>
            <StatusPill status={receipt.result} size="md" />
          </div>

          {receipt.result === "FAIL" || receipt.result === "PARTIAL" ? (
            <div className="rounded-md border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-3.5 text-sm text-[var(--status-warn-fg)]">
              An accessibility issue has been automatically created for event organizers to review and resolve.
            </div>
          ) : null}

          {receipt.notes ? (
            <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Recorded Notes
              </p>
              <p className="mt-1 text-sm text-[#0F172A]">{receipt.notes}</p>
            </div>
          ) : null}
        </div>
      ) : (
        <form
          id="verify-check-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-5"
        >
          {apiError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-3 text-sm text-[var(--status-fail-fg)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{apiError}</span>
            </div>
          ) : null}

          <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="neutral">{assignment.requirement_pillar}</Badge>
              <StatusPill status={assignment.requirement_criticality} />
            </div>
            <p className="mt-2 text-base font-semibold text-[#0F172A]">
              {formatRequirementType(assignment.requirement_type)}
            </p>
            <div className="mt-2 flex flex-col gap-1 text-sm text-[#334155]">
              <span>Event: {assignment.event_title}</span>
              <span>
                Zone: {assignment.zone_name} ({assignment.zone_type})
              </span>
              <span className="font-data text-xs">
                {formatTargetValue(assignment.requirement_target_value)}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-[#0F172A]">
              Check Result
            </span>
            <div
              role="radiogroup"
              aria-label="Check result"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            >
              {RESULT_OPTIONS.map((option) => {
                const isSelected = selectedResult === option.value;
                const Icon = option.Icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => {
                      setSelectedResult(option.value);
                      if (
                        option.value === "PASS" ||
                        option.value === "NOT_APPLICABLE"
                      ) {
                        setNotesError(null);
                      }
                    }}
                    className={[
                      "flex min-h-[52px] items-start justify-between gap-2.5 rounded-lg border p-3.5 text-left transition-colors",
                      isSelected
                        ? option.activeClass
                        : "border-[var(--border-strong)] bg-white text-[#0F172A] hover:bg-[var(--bg-subtle)]",
                    ].join(" ")}
                  >
                    <div className="flex items-start gap-2.5">
                      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden={true} />
                      <div>
                        <div className="text-sm font-semibold">{option.label}</div>
                        <div className="mt-0.5 text-xs opacity-90">
                          {option.description}
                        </div>
                      </div>
                    </div>
                    {isSelected ? (
                      <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {submitAttempted && !selectedResult ? (
              <p role="alert" className="text-xs font-medium text-[#b91c1c]">
                Please select a check result
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="verify-notes"
                className="text-sm font-semibold text-[#0F172A]"
              >
                Observation notes
              </label>
              <Badge variant={requiresNotes ? "warn" : "neutral"}>
                {requiresNotes
                  ? "Required for FAIL / PARTIAL (min 10 chars)"
                  : "Optional"}
              </Badge>
            </div>
            <Textarea
              id="verify-notes"
              rows={4}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                if (notesError && e.target.value.trim().length >= 10) {
                  setNotesError(null);
                }
              }}
              placeholder="Describe slope, clearance, signage visibility, or obstruction details..."
              error={notesError ?? undefined}
              helperText="Describe what you observed on site. Avoid personal or medical details."
            />
            <div className="flex justify-end">
              <span className="tabular-nums text-xs text-[#334155]">
                {notes.trim().length} characters
              </span>
            </div>
          </div>

          <Input
            label="Evidence photo URL (optional)"
            type="url"
            value={photoUrl}
            onChange={(e) => {
              setPhotoUrl(e.target.value);
              if (photoError) setPhotoError(null);
            }}
            placeholder="https://example.com/evidence-photo.jpg"
            error={photoError ?? undefined}
          />
        </form>
      )}
    </Drawer>
  );
}
