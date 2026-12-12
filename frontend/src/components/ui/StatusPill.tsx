import type { ComponentType } from "react";
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Circle,
  CircleCheck,
  Clock,
  FileEdit,
  Globe,
  Info,
  MinusCircle,
  ShieldAlert,
  Star,
  XCircle,
} from "lucide-react";
import type {
  EventStatus,
  IssueSeverity,
  IssueStatus,
  RequirementCriticality,
  RequirementStatus,
  VerificationResult,
} from "@/lib/types";

export type StatusValue =
  | EventStatus
  | RequirementStatus
  | VerificationResult
  | IssueSeverity
  | IssueStatus
  | RequirementCriticality;

type StatusTone = "pass" | "warn" | "fail" | "info" | "neutral";

interface StatusConfig {
  label: string;
  tone: StatusTone;
  Icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const TONE_CLASSES: Record<StatusTone, string> = {
  pass:
    "bg-[var(--status-pass-bg)] text-[var(--status-pass-fg)] border-[var(--status-pass-border)]",
  warn:
    "bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)] border-[var(--status-warn-border)]",
  fail:
    "bg-[var(--status-fail-bg)] text-[var(--status-fail-fg)] border-[var(--status-fail-border)]",
  info:
    "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-border)]",
  neutral:
    "bg-[var(--status-neutral-bg)] text-[var(--status-neutral-fg)] border-[var(--status-neutral-border)]",
};

const STATUS_MAP: Record<StatusValue, StatusConfig> = {
  // EventStatus
  DRAFT: { label: "Draft", tone: "neutral", Icon: FileEdit },
  PUBLISHED: { label: "Published", tone: "pass", Icon: Globe },
  COMPLETED: { label: "Completed", tone: "info", Icon: CircleCheck },
  CANCELLED: { label: "Cancelled", tone: "neutral", Icon: XCircle },

  // RequirementStatus
  PENDING: { label: "Pending", tone: "neutral", Icon: Circle },
  IN_PROGRESS: { label: "In Progress", tone: "info", Icon: Clock },
  VERIFIED: { label: "Verified", tone: "pass", Icon: CheckCircle2 },
  FAILED: { label: "Failed", tone: "fail", Icon: XCircle },
  NOT_APPLICABLE: { label: "Not Applicable", tone: "neutral", Icon: MinusCircle },

  // VerificationResult
  PASS: { label: "Pass", tone: "pass", Icon: CheckCircle2 },
  FAIL: { label: "Fail", tone: "fail", Icon: XCircle },
  PARTIAL: { label: "Partial", tone: "warn", Icon: AlertTriangle },

  // IssueSeverity
  CRITICAL: { label: "Critical", tone: "fail", Icon: AlertOctagon },
  HIGH: { label: "High", tone: "info", Icon: AlertCircle },
  MEDIUM: { label: "Medium", tone: "warn", Icon: AlertTriangle },
  LOW: { label: "Low", tone: "neutral", Icon: Info },

  // IssueStatus
  OPEN: { label: "Open", tone: "fail", Icon: AlertCircle },
  RESOLVED: { label: "Resolved", tone: "pass", Icon: CheckCircle2 },
  CLOSED: { label: "Closed", tone: "neutral", Icon: Archive },

  // RequirementCriticality
  REQUIRED: { label: "Required", tone: "fail", Icon: ShieldAlert },
  IMPORTANT: { label: "Important", tone: "warn", Icon: AlertTriangle },
  RECOMMENDED: { label: "Recommended", tone: "info", Icon: Star },
};

export interface StatusPillProps {
  status: StatusValue;
  label?: string;
  size?: "sm" | "md";
  className?: string;
}

export function StatusPill({
  status,
  label,
  size = "sm",
  className = "",
}: StatusPillProps) {
  const config = STATUS_MAP[status];
  const { Icon } = config;
  const sizeClass =
    size === "md" ? "px-2.5 py-1 text-xs gap-1.5" : "px-2 py-0.5 text-xs gap-1";

  return (
    <span
      className={`inline-flex items-center rounded-md border font-medium leading-tight tracking-[0.01em] whitespace-nowrap ${TONE_CLASSES[config.tone]} ${sizeClass} ${className}`.trim()}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
      <span>{label ?? config.label}</span>
    </span>
  );
}
