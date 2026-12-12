import { useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  Building2,
  ChevronDown,
  ChevronRight,
  DoorOpen,
  GripVertical,
  Landmark,
  Layers,
  LayoutGrid,
  Pencil,
  Plus,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui";
import type { ZoneType, ZoneWithChildren } from "@/lib/types";

const ZONE_ICONS: Record<ZoneType, LucideIcon> = {
  VENUE: Landmark,
  BUILDING: Building2,
  FLOOR: Layers,
  ROOM: DoorOpen,
  AREA: LayoutGrid,
};

export interface ZoneTreeProps {
  nodes: ZoneWithChildren[];
  requirementCountByZone?: Record<string, number>;
  onReorderSiblings: (
    parentZoneId: string | null,
    siblings: ZoneWithChildren[],
    oldIndex: number,
    newIndex: number
  ) => void;
  onAddChild: (parentZone: ZoneWithChildren) => void;
  onEdit: (zone: ZoneWithChildren) => void;
  onDelete: (zone: ZoneWithChildren) => void;
  depth?: number;
  parentZoneId?: string | null;
}

interface SortableZoneRowProps {
  zone: ZoneWithChildren;
  siblings: ZoneWithChildren[];
  index: number;
  totalSiblings: number;
  depth: number;
  parentZoneId: string | null;
  requirementCountByZone?: Record<string, number>;
  onReorderSiblings: ZoneTreeProps["onReorderSiblings"];
  onAddChild: (parentZone: ZoneWithChildren) => void;
  onEdit: (zone: ZoneWithChildren) => void;
  onDelete: (zone: ZoneWithChildren) => void;
}

function SortableZoneRow({
  zone,
  siblings,
  index,
  totalSiblings,
  depth,
  parentZoneId,
  requirementCountByZone,
  onReorderSiblings,
  onAddChild,
  onEdit,
  onDelete,
}: SortableZoneRowProps) {
  const [expanded, setExpanded] = useState(true);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: zone.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const hasChildren = zone.children.length > 0;
  const Icon = ZONE_ICONS[zone.zone_type];
  const reqCount = requirementCountByZone?.[zone.id] ?? 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={isDragging ? "relative z-10 opacity-75" : ""}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-3 py-2.5 hover:bg-[var(--bg-subtle)]"
        style={{ paddingLeft: `${depth * 24 + 12}px` }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            className="inline-flex h-8 w-8 shrink-0 cursor-grab items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] active:cursor-grabbing"
            aria-label={`Drag ${zone.name} to reorder`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4" aria-hidden="true" />
          </button>

          {hasChildren ? (
            <button
              type="button"
              aria-expanded={expanded}
              aria-label={
                expanded ? `Collapse ${zone.name}` : `Expand ${zone.name}`
              }
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
            >
              {expanded ? (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          ) : (
            <span className="inline-block h-7 w-7 shrink-0" aria-hidden="true" />
          )}

          <Icon
            className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
            aria-hidden="true"
          />

          <span className="truncate text-sm font-medium text-[var(--text-primary)]">
            {zone.name}
          </span>

          <Badge variant="neutral" size="sm">
            {zone.zone_type}
          </Badge>

          <Badge variant="info" size="sm" className="font-data">
            {reqCount} {reqCount === 1 ? "req" : "reqs"}
          </Badge>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={index === 0}
            aria-label={`Move ${zone.name} up`}
            onClick={() =>
              onReorderSiblings(parentZoneId, siblings, index, index - 1)
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={index === totalSiblings - 1}
            aria-label={`Move ${zone.name} down`}
            onClick={() =>
              onReorderSiblings(parentZoneId, siblings, index, index + 1)
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={`Add child zone under ${zone.name}`}
            onClick={() => onAddChild(zone)}
            className="inline-flex h-8 items-center gap-1 rounded px-2 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-subtle)]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Add Child</span>
          </button>

          <button
            type="button"
            aria-label={`Edit ${zone.name}`}
            onClick={() => onEdit(zone)}
            className="inline-flex h-8 w-8 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={`Delete ${zone.name}`}
            onClick={() => onDelete(zone)}
            className="inline-flex h-8 w-8 items-center justify-center rounded text-[#b91c1c] hover:bg-[var(--status-fail-bg)]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {hasChildren && expanded ? (
        <div className="border-l border-[#E2E8F0]" style={{ marginLeft: `${depth * 24 + 24}px` }}>
          <ZoneTree
            nodes={zone.children}
            requirementCountByZone={requirementCountByZone}
            onReorderSiblings={onReorderSiblings}
            onAddChild={onAddChild}
            onEdit={onEdit}
            onDelete={onDelete}
            depth={depth + 1}
            parentZoneId={zone.id}
          />
        </div>
      ) : null}
    </div>
  );
}

export function ZoneTree({
  nodes,
  requirementCountByZone,
  onReorderSiblings,
  onAddChild,
  onEdit,
  onDelete,
  depth = 0,
  parentZoneId = null,
}: ZoneTreeProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = nodes.findIndex((node) => node.id === active.id);
    const newIndex = nodes.findIndex((node) => node.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    onReorderSiblings(parentZoneId, nodes, oldIndex, newIndex);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={nodes.map((node) => node.id)}
        strategy={verticalListSortingStrategy}
      >
        <div>
          {nodes.map((zone, index) => (
            <SortableZoneRow
              key={zone.id}
              zone={zone}
              siblings={nodes}
              index={index}
              totalSiblings={nodes.length}
              depth={depth}
              parentZoneId={parentZoneId}
              requirementCountByZone={requirementCountByZone}
              onReorderSiblings={onReorderSiblings}
              onAddChild={onAddChild}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
