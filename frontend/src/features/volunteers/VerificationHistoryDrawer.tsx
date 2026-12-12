import { useMemo } from "react";
import { AlertCircle, Clock, ExternalLink, History } from "lucide-react";
import {
  Badge,
  Drawer,
  EmptyState,
  Skeleton,
  StatusPill,
} from "@/components/ui";
import { formatRequirementType } from "@/lib/constants";
import { parseApiError } from "@/lib/errors";
import { formatDateTime } from "@/lib/formatters";
import { useVerificationHistory } from "./useVolunteer";

export interface VerificationHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  requirementId: string | null;
  requirementLabel?: string;
}

export function VerificationHistoryDrawer({
  open,
  onClose,
  requirementId,
  requirementLabel,
}: VerificationHistoryDrawerProps) {
  const { data, isLoading, error } = useVerificationHistory(
    open ? requirementId : null,
  );

  const sortedVerifications = useMemo(() => {
    if (!data?.verifications) return [];
    return [...data.verifications].sort((a, b) => {
      return (
        new Date(b.verified_at).getTime() - new Date(a.verified_at).getTime()
      );
    });
  }, [data]);

  const title = data
    ? formatRequirementType(data.requirement_type)
    : requirementLabel || "Verification History";

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      description={
        data
          ? `${data.requirement_pillar} · ${data.total_verifications} check(s) recorded`
          : "Chronological verification log"
      }
    >
      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-3 text-sm text-[var(--status-fail-fg)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{parseApiError(error).message}</span>
        </div>
      ) : !data || sortedVerifications.length === 0 ? (
        <EmptyState
          icon={History}
          title="No checks submitted yet"
          description="No checks submitted yet for this requirement."
        />
      ) : (
        <div className="flex flex-col gap-5">
          {data.latest_result ? (
            <div className="flex items-center justify-between rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Latest Result
                </span>
                <Badge variant="neutral">{data.requirement_pillar}</Badge>
              </div>
              <StatusPill status={data.latest_result} size="md" />
            </div>
          ) : null}

          <ol className="relative ml-2 border-l border-[var(--border-default)] pl-5">
            {sortedVerifications.map((item) => (
              <li key={item.id} className="relative pb-6 last:pb-0">
                <span
                  aria-hidden="true"
                  className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[var(--accent)] ring-1 ring-[var(--border-default)]"
                />
                <div className="flex flex-col gap-2 rounded-md border border-[var(--border-default)] bg-white p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusPill status={item.result} />
                    <span className="font-data inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDateTime(item.verified_at)}
                    </span>
                  </div>

                  {item.notes ? (
                    <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                      {item.notes}
                    </p>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">
                      No observation notes recorded.
                    </p>
                  )}

                  {item.photo_url ? (
                    <a
                      href={item.photo_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-[var(--accent)] underline hover:text-[var(--accent-hover)]"
                    >
                      <span>View evidence photo</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Drawer>
  );
}
