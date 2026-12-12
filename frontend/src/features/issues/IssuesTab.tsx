import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  createColumnHelper,
  flexRender,
  tableFeatures,
  useTable,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  Button,
  EmptyState,
  Select,
  Skeleton,
  StatusPill,
  type SelectOption,
  type StatusValue,
} from "@/components/ui";
import { formatRequirementType, PILLAR_META } from "@/lib/constants";
import { parseApiError } from "@/lib/errors";
import { formatDate } from "@/lib/formatters";
import type {
  AccessibilityPillar,
  IssueSeverity,
  IssueStatus,
  IssueWithDetails,
} from "@/lib/types";
import { IssueDetailDrawer } from "./IssueDetailDrawer";
import { useEventIssues, useIssueSummary } from "./useIssues";

export interface IssuesTabProps {
  eventId: string;
}

const STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "", label: "All statuses" },
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];

const SEVERITY_FILTER_OPTIONS: SelectOption[] = [
  { value: "", label: "All severities" },
  { value: "CRITICAL", label: "Critical" },
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
];

const features = tableFeatures({});
const columnHelper = createColumnHelper<typeof features, IssueWithDetails>();

export function IssuesTab({ eventId }: IssuesTabProps) {
  const [statusFilter, setStatusFilter] = useState<IssueStatus | "">("");
  const [severityFilter, setSeverityFilter] = useState<IssueSeverity | "">("");
  const [selectedIssue, setSelectedIssue] = useState<IssueWithDetails | null>(
    null
  );

  const summaryQuery = useIssueSummary(eventId);
  const issuesQuery = useEventIssues(eventId, statusFilter, severityFilter);

  const issues = useMemo(() => issuesQuery.data ?? [], [issuesQuery.data]);

  const columns = useMemo<
    ColumnDef<typeof features, IssueWithDetails, unknown>[]
  >(
    () => [
      columnHelper.accessor("requirement_type", {
        header: "Issue",
        cell: (info) => {
          const issue = info.row.original;
          return (
            <button
              type="button"
              onClick={() => setSelectedIssue(issue)}
              className="group flex w-full flex-col items-start gap-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <span className="font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)] group-hover:underline">
                {formatRequirementType(issue.requirement_type)}
              </span>
              <span className="line-clamp-2 text-xs text-[var(--text-secondary)]">
                {issue.description}
              </span>
            </button>
          );
        },
      }) as ColumnDef<typeof features, IssueWithDetails, unknown>,
      columnHelper.accessor("zone_name", {
        header: "Zone",
        cell: (info) => (
          <span className="text-sm text-[var(--text-primary)]">
            {info.getValue()}
          </span>
        ),
      }) as ColumnDef<typeof features, IssueWithDetails, unknown>,
      columnHelper.accessor("requirement_pillar", {
        header: "Pillar",
        cell: (info) => {
          const raw = info.getValue();
          const label =
            PILLAR_META[raw as AccessibilityPillar]?.shortLabel ?? raw;
          return (
            <span className="text-sm text-[var(--text-secondary)]">
              {label}
            </span>
          );
        },
      }) as ColumnDef<typeof features, IssueWithDetails, unknown>,
      columnHelper.accessor("severity", {
        header: "Severity",
        cell: (info) => <StatusPill status={info.getValue() as StatusValue} />,
      }) as ColumnDef<typeof features, IssueWithDetails, unknown>,
      columnHelper.accessor("status", {
        header: "Status",
        cell: (info) => <StatusPill status={info.getValue() as StatusValue} />,
      }) as ColumnDef<typeof features, IssueWithDetails, unknown>,
      columnHelper.accessor("created_at", {
        header: "Reported",
        cell: (info) => (
          <span className="font-data text-xs text-[var(--text-secondary)]">
            {formatDate(info.getValue())}
          </span>
        ),
      }) as ColumnDef<typeof features, IssueWithDetails, unknown>,
      columnHelper.display({
        id: "action",
        header: () => <span className="sr-only">Action</span>,
        cell: (info) => (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIssue(info.row.original)}
            >
              Review
            </Button>
          </div>
        ),
      }) as ColumnDef<typeof features, IssueWithDetails, unknown>,
    ],
    []
  );

  const table = useTable<typeof features, IssueWithDetails>({
    features,
    data: issues,
    columns,
  });

  const hasActiveFilters = statusFilter !== "" || severityFilter !== "";
  const summary = summaryQuery.data;

  return (
    <div className="space-y-6">
      {/* 4-KPI Strip */}
      <section aria-label="Issue summary metrics">
        {summaryQuery.isLoading ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : summary ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-lg border border-[var(--border-default)] bg-white p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Open Issues
              </p>
              <p className="font-data mt-2 text-2xl font-semibold text-[var(--text-primary)]">
                {summary.open}
              </p>
            </div>

            <div
              className={[
                "rounded-lg border p-4",
                summary.critical_open > 0
                  ? "border-[var(--status-fail-border)] bg-[#FEF2F2]"
                  : "border-[var(--border-default)] bg-white",
              ].join(" ")}
            >
              <p
                className={[
                  "text-xs font-medium",
                  summary.critical_open > 0
                    ? "text-[var(--status-fail-fg)]"
                    : "text-[var(--text-muted)]",
                ].join(" ")}
              >
                Critical Open
              </p>
              <p
                className={[
                  "font-data mt-2 text-2xl font-semibold",
                  summary.critical_open > 0
                    ? "text-[var(--status-fail-fg)]"
                    : "text-[var(--text-primary)]",
                ].join(" ")}
              >
                {summary.critical_open}
              </p>
            </div>

            <div className="rounded-lg border border-[var(--border-default)] bg-white p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                In Progress
              </p>
              <p className="font-data mt-2 text-2xl font-semibold text-[var(--text-primary)]">
                {summary.in_progress}
              </p>
            </div>

            <div className="rounded-lg border border-[var(--border-default)] bg-white p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Resolution Rate
              </p>
              <p className="font-data mt-2 text-2xl font-semibold text-[var(--text-primary)]">
                {summary.resolution_rate.toFixed(0)}%
              </p>
            </div>
          </div>
        ) : null}
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
        <div className="grid w-full grid-cols-1 gap-4 sm:w-auto sm:grid-cols-2">
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as IssueStatus | "")}
            options={STATUS_FILTER_OPTIONS}
            containerClassName="sm:w-44"
          />
          <Select
            label="Severity"
            value={severityFilter}
            onChange={(e) =>
              setSeverityFilter(e.target.value as IssueSeverity | "")
            }
            options={SEVERITY_FILTER_OPTIONS}
            containerClassName="sm:w-44"
          />
        </div>

        {hasActiveFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatusFilter("");
              setSeverityFilter("");
            }}
          >
            Clear filters
          </Button>
        ) : null}
      </div>

      {/* Issues Table */}
      {issuesQuery.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-12" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : issuesQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] px-4 py-3 text-sm text-[var(--status-fail-fg)]"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{parseApiError(issuesQuery.error).message}</span>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void issuesQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : issues.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={
            hasActiveFilters
              ? "No matching accessibility issues"
              : "No open accessibility issues"
          }
          description={
            hasActiveFilters
              ? "No issues match the selected status and severity filters."
              : "No open accessibility issues reported for this event."
          }
          action={
            hasActiveFilters ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStatusFilter("");
                  setSeverityFilter("");
                }}
              >
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--border-default)] bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      scope="col"
                      className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="bg-white transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3.5 align-top">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <IssueDetailDrawer
        issue={selectedIssue}
        eventId={eventId}
        open={selectedIssue !== null}
        onClose={() => setSelectedIssue(null)}
      />
    </div>
  );
}
