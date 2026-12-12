import { useMemo, useState } from "react";
import { flexRender } from "@tanstack/react-table";
import {
  getCoreRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";
import { toast } from "sonner";
import {
  AlertCircle,
  ClipboardList,
  History,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Select,
  Skeleton,
  StatusPill,
} from "@/components/ui";
import {
  PILLAR_META,
  PILLAR_ORDER,
  formatRequirementType,
} from "@/lib/constants";
import { parseApiError } from "@/lib/errors";
import type {
  AccessibilityPillar,
  RequirementStatus,
  RequirementWithDetails,
  TargetValue,
} from "@/lib/types";
import { VerificationHistoryDrawer } from "@/features/volunteers/VerificationHistoryDrawer";
import { AssignVolunteerDialog } from "./AssignVolunteerDialog";
import { RequirementFormDialog } from "./RequirementFormDialog";
import {
  useDeleteRequirement,
  useEventZones,
  useRequirementsDetailed,
} from "./useRequirements";

export interface RequirementsTabProps {
  eventId: string;
}

function formatBlueprintTarget(target: TargetValue): string {
  if (target.type === "boolean") {
    return target.value ? "Yes / Required" : "No / Optional";
  }
  return `Minimum: ${target.value}`;
}

export function RequirementsTab({ eventId }: RequirementsTabProps) {
  const [pillarFilter, setPillarFilter] = useState<AccessibilityPillar | "ALL">(
    "ALL",
  );
  const [statusFilter, setStatusFilter] = useState<RequirementStatus | "ALL">(
    "ALL",
  );
  const [zoneFilter, setZoneFilter] = useState<string>("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [editingRequirement, setEditingRequirement] =
    useState<RequirementWithDetails | null>(null);
  const [assignTarget, setAssignTarget] =
    useState<RequirementWithDetails | null>(null);
  const [historyTarget, setHistoryTarget] =
    useState<RequirementWithDetails | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<RequirementWithDetails | null>(null);

  const {
    data: requirements = [],
    isLoading,
    error,
  } = useRequirementsDetailed(eventId);
  const { data: zones = [] } = useEventZones(eventId);
  const deleteMutation = useDeleteRequirement(eventId);

  const pillarCounts = useMemo(() => {
    const counts: Record<AccessibilityPillar, number> = {
      VENUE: 0,
      COMMUNICATION: 0,
      SEATING: 0,
      FACILITIES: 0,
    };
    for (const req of requirements) {
      counts[req.pillar] = (counts[req.pillar] ?? 0) + 1;
    }
    return counts;
  }, [requirements]);

  const filteredRequirements = useMemo(() => {
    return requirements.filter((req) => {
      if (pillarFilter !== "ALL" && req.pillar !== pillarFilter) return false;
      if (statusFilter !== "ALL" && req.status !== statusFilter) return false;
      if (zoneFilter !== "ALL" && req.zone_id !== zoneFilter) return false;
      return true;
    });
  }, [requirements, pillarFilter, statusFilter, zoneFilter]);

  const columns = useMemo<LegacyColumnDef<RequirementWithDetails>[]>(
    () => [
      {
        accessorKey: "requirement_type",
        header: "Requirement",
        cell: (info) => (
          <span className="font-medium text-[var(--text-primary)]">
            {formatRequirementType(info.row.original.requirement_type)}
          </span>
        ),
      },
      {
        accessorKey: "pillar",
        header: "Pillar",
        cell: (info) => (
          <Badge variant="neutral">
            {PILLAR_META[info.row.original.pillar].shortLabel}
          </Badge>
        ),
      },
      {
        accessorKey: "zone_name",
        header: "Zone",
        cell: (info) => (
          <span className="text-sm text-[var(--text-secondary)]">
            {info.row.original.zone_name || "Unassigned zone"}
          </span>
        ),
      },
      {
        accessorKey: "target_value",
        header: "Target",
        cell: (info) => (
          <span className="font-data text-xs text-[var(--text-secondary)]">
            {formatBlueprintTarget(info.row.original.target_value)}
          </span>
        ),
      },
      {
        accessorKey: "criticality",
        header: "Criticality",
        cell: (info) => <StatusPill status={info.row.original.criticality} />,
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: (info) => <StatusPill status={info.row.original.status} />,
      },
      {
        accessorKey: "assigned_volunteer_name",
        header: "Assigned To",
        cell: (info) => {
          const name = info.row.original.assigned_volunteer_name;
          return name ? (
            <span className="text-sm font-medium text-[var(--text-primary)]">
              {name}
            </span>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">Unassigned</span>
          );
        },
      },
      {
        id: "actions",
        header: "Actions",
        cell: (info) => {
          const row = info.row.original;
          const label = formatRequirementType(row.requirement_type);
          return (
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                onClick={() => setAssignTarget(row)}
                aria-label={`Assign volunteer to ${label}`}
              >
                Assign
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                leftIcon={<History className="h-3.5 w-3.5" />}
                onClick={() => setHistoryTarget(row)}
                aria-label={`View verification history for ${label}`}
              >
                History
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                leftIcon={<Pencil className="h-3.5 w-3.5" />}
                onClick={() => {
                  setEditingRequirement(row);
                  setFormOpen(true);
                }}
                aria-label={`Edit ${label}`}
              >
                Edit
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                leftIcon={<Trash2 className="h-3.5 w-3.5 text-[#b91c1c]" />}
                onClick={() => setDeleteTarget(row)}
                aria-label={`Delete ${label}`}
              >
                Delete
              </Button>
            </div>
          );
        },
      },
    ],
    [],
  );

  const table = useLegacyTable({
    data: filteredRequirements,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      toast.success("Requirement deleted.");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-4 text-sm text-[var(--status-fail-fg)]"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{parseApiError(error).message}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filter by accessibility pillar"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={pillarFilter === "ALL"}
            onClick={() => setPillarFilter("ALL")}
            className={[
              "inline-flex min-h-[36px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
              pillarFilter === "ALL"
                ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
                : "border-[var(--border-default)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]",
            ].join(" ")}
          >
            <span>All</span>
            <span className="font-data rounded bg-white/80 px-1.5 py-0.5 text-[11px]">
              {requirements.length}
            </span>
          </button>

          {PILLAR_ORDER.map((pillarKey) => {
            const isActive = pillarFilter === pillarKey;
            return (
              <button
                key={pillarKey}
                type="button"
                aria-pressed={isActive}
                onClick={() => setPillarFilter(pillarKey)}
                className={[
                  "inline-flex min-h-[36px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                  isActive
                    ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
                    : "border-[var(--border-default)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]",
                ].join(" ")}
              >
                <span>{PILLAR_META[pillarKey].shortLabel}</span>
                <span className="font-data rounded bg-white/80 px-1.5 py-0.5 text-[11px]">
                  {pillarCounts[pillarKey]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Select
            aria-label="Filter by requirement status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as RequirementStatus | "ALL")
            }
            options={[
              { value: "ALL", label: "All Statuses" },
              { value: "PENDING", label: "Pending" },
              { value: "IN_PROGRESS", label: "In Progress" },
              { value: "VERIFIED", label: "Verified" },
              { value: "FAILED", label: "Failed" },
              { value: "NOT_APPLICABLE", label: "Not Applicable" },
            ]}
            containerClassName="min-w-[150px]"
          />

          <Select
            aria-label="Filter by zone"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            options={[
              { value: "ALL", label: "All Zones" },
              ...zones.map((z) => ({ value: z.id, label: z.name })),
            ]}
            containerClassName="min-w-[160px]"
          />

          <Button
            type="button"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setEditingRequirement(null);
              setFormOpen(true);
            }}
          >
            Add Requirement
          </Button>
        </div>
      </div>

      {requirements.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No accessibility requirements yet"
          description="Build your 4-pillar accessibility blueprint by adding requirements for each venue zone."
          action={
            <Button
              type="button"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setEditingRequirement(null);
                setFormOpen(true);
              }}
            >
              Add First Requirement
            </Button>
          }
        />
      ) : filteredRequirements.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No matching requirements"
          description="Try clearing the pillar, status, or zone filters to see all requirements."
          action={
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setPillarFilter("ALL");
                setStatusFilter("ALL");
                setZoneFilter("ALL");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--border-default)] bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr
                  key={headerGroup.id}
                  className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                >
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      scope="col"
                      className={[
                        "px-4 py-3 whitespace-nowrap",
                        header.id === "actions" ? "text-right" : "",
                      ].join(" ")}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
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
                  className="transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 align-middle">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RequirementFormDialog
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingRequirement(null);
        }}
        eventId={eventId}
        requirement={editingRequirement}
        defaultPillar={pillarFilter === "ALL" ? "VENUE" : pillarFilter}
      />

      <AssignVolunteerDialog
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        requirementId={assignTarget?.id ?? null}
        eventId={eventId}
        requirementLabel={
          assignTarget
            ? `${formatRequirementType(assignTarget.requirement_type)} (${assignTarget.zone_name ?? "Zone"})`
            : undefined
        }
      />

      <VerificationHistoryDrawer
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        requirementId={historyTarget?.id ?? null}
        requirementLabel={
          historyTarget
            ? formatRequirementType(historyTarget.requirement_type)
            : undefined
        }
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete Requirement"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${formatRequirementType(deleteTarget.requirement_type)}"? Existing assignments and history for this requirement will be removed.`
            : undefined
        }
        confirmLabel="Delete Requirement"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
