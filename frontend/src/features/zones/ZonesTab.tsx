import { useEffect, useMemo, useState } from "react";
import { arrayMove } from "@dnd-kit/sortable";
import { useQuery } from "@tanstack/react-query";
import { Landmark, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { api } from "@/lib/api";
import { parseApiError } from "@/lib/errors";
import type {
  RequirementResponse,
  ZoneResponse,
  ZoneWithChildren,
} from "@/lib/types";
import { ZoneFormDialog } from "./ZoneFormDialog";
import { ZoneTree } from "./ZoneTree";
import {
  useDeleteZone,
  useReorderZones,
  useZoneTree,
  useZones,
} from "./useZones";

export interface ZonesTabProps {
  eventId: string;
}

function replaceSiblingsInTree(
  tree: ZoneWithChildren[],
  parentZoneId: string | null,
  nextSiblings: ZoneWithChildren[]
): ZoneWithChildren[] {
  if (parentZoneId === null) {
    return nextSiblings;
  }

  return tree.map((node) => {
    if (node.id === parentZoneId) {
      return { ...node, children: nextSiblings };
    }
    if (node.children.length > 0) {
      return {
        ...node,
        children: replaceSiblingsInTree(node.children, parentZoneId, nextSiblings),
      };
    }
    return node;
  });
}

export function ZonesTab({ eventId }: ZonesTabProps) {
  const {
    data: zoneTree,
    isLoading: treeLoading,
    isError: treeIsError,
    error: treeError,
    refetch,
  } = useZoneTree(eventId);
  const { data: flatZones = [] } = useZones(eventId);
  const reorderZones = useReorderZones(eventId);
  const deleteZone = useDeleteZone(eventId);

  const { data: requirements = [] } = useQuery<RequirementResponse[]>({
    queryKey: ["event-requirements", eventId],
    queryFn: async () => {
      const response = await api.get<RequirementResponse[]>(
        `/events/${eventId}/requirements`
      );
      return response.data;
    },
    enabled: Boolean(eventId),
  });

  const [localTree, setLocalTree] = useState<ZoneWithChildren[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const [reorderError, setReorderError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<ZoneResponse | null>(null);
  const [defaultParentId, setDefaultParentId] = useState<string | null>(null);
  const [zoneToDelete, setZoneToDelete] = useState<ZoneWithChildren | null>(null);

  useEffect(() => {
    setLocalTree(zoneTree?.zones ?? []);
  }, [zoneTree]);

  const requirementCountByZone = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const req of requirements) {
      counts[req.zone_id] = (counts[req.zone_id] ?? 0) + 1;
    }
    return counts;
  }, [requirements]);

  const handleOpenCreateRoot = () => {
    setEditingZone(null);
    setDefaultParentId(null);
    setDialogOpen(true);
  };

  const handleOpenAddChild = (parentZone: ZoneWithChildren) => {
    setEditingZone(null);
    setDefaultParentId(parentZone.id);
    setDialogOpen(true);
  };

  const handleOpenEdit = (zone: ZoneWithChildren) => {
    setEditingZone(zone);
    setDefaultParentId(null);
    setDialogOpen(true);
  };

  const handleReorderSiblings = async (
    parentZoneId: string | null,
    siblings: ZoneWithChildren[],
    oldIndex: number,
    newIndex: number
  ) => {
    if (
      oldIndex < 0 ||
      newIndex < 0 ||
      oldIndex >= siblings.length ||
      newIndex >= siblings.length ||
      oldIndex === newIndex
    ) {
      return;
    }

    const movedZone = siblings[oldIndex];
    const previousTree = localTree;
    const reorderedSiblings = arrayMove(siblings, oldIndex, newIndex);
    const nextTree = replaceSiblingsInTree(
      localTree,
      parentZoneId,
      reorderedSiblings
    );

    setReorderError(null);
    setLocalTree(nextTree);
    setAnnouncement(
      `Moved ${movedZone.name} to position ${newIndex + 1} of ${reorderedSiblings.length}.`
    );

    try {
      await reorderZones.mutateAsync({
        zone_ids: reorderedSiblings.map((z) => z.id),
      });
    } catch (error) {
      setLocalTree(previousTree);
      const message = parseApiError(error).message;
      setReorderError(message);
      setAnnouncement(`Could not reorder ${movedZone.name}. Restored previous order.`);
      toast.error(message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!zoneToDelete) return;
    try {
      await deleteZone.mutateAsync(zoneToDelete.id);
      toast.success(`Deleted zone "${zoneToDelete.name}".`);
      setZoneToDelete(null);
    } catch (error) {
      toast.error(parseApiError(error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Venue Zones Hierarchy
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Organize spaces from Venue down to Building, Floor, Room, and Area. Use drag handles or Up/Down buttons to reorder.
          </p>
        </div>

        <Button type="button" onClick={handleOpenCreateRoot}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{flatZones.length === 0 ? "Add Venue Zone" : "Add Zone"}</span>
        </Button>
      </div>

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {reorderError ? (
        <div
          role="alert"
          className="rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-3 text-sm text-[var(--status-fail-fg)]"
        >
          Failed to save zone order: {reorderError}
        </div>
      ) : null}

      {treeLoading ? (
        <div className="space-y-2 rounded-lg border border-[var(--border-default)] p-4">
          <Skeleton variant="line" className="h-10 w-full" />
          <Skeleton variant="line" className="h-10 w-full" />
          <Skeleton variant="line" className="h-10 w-full" />
        </div>
      ) : treeIsError ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-4 text-sm text-[var(--status-fail-fg)]"
        >
          <p className="font-semibold">Unable to load zones</p>
          <p className="mt-1">{parseApiError(treeError).message}</p>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="mt-3"
            onClick={() => void refetch()}
          >
            Retry
          </Button>
        </div>
      ) : localTree.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="No zones configured yet"
          description="Start by adding a root Venue zone. You can then nest buildings, floors, rooms, and specific areas."
          action={
            <Button type="button" onClick={handleOpenCreateRoot}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Venue Zone</span>
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[var(--border-default)] bg-white">
          <ZoneTree
            nodes={localTree}
            requirementCountByZone={requirementCountByZone}
            onReorderSiblings={(pid, sibs, oldIdx, newIdx) =>
              void handleReorderSiblings(pid, sibs, oldIdx, newIdx)
            }
            onAddChild={handleOpenAddChild}
            onEdit={handleOpenEdit}
            onDelete={(zone) => setZoneToDelete(zone)}
          />
        </div>
      )}

      <ZoneFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        eventId={eventId}
        zonesTree={localTree}
        flatZones={flatZones}
        editingZone={editingZone}
        defaultParentZoneId={defaultParentId}
      />

      <ConfirmDialog
        open={Boolean(zoneToDelete)}
        onClose={() => setZoneToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        variant="danger"
        title={`Delete ${zoneToDelete?.name ?? "zone"}?`}
        description={
          zoneToDelete
            ? `Deleting ${zoneToDelete.name} also deletes all nested child zones and their accessibility requirements.`
            : undefined
        }
        confirmLabel="Delete Zone"
        loading={deleteZone.isPending}
      />
    </div>
  );
}
