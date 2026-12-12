import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button, Dialog, Input, Select, Textarea } from "@/components/ui";
import { parseApiError } from "@/lib/errors";
import type { ZoneResponse, ZoneType, ZoneWithChildren } from "@/lib/types";
import { useCreateZone, useUpdateZone } from "./useZones";

const ZONE_TYPES: ReadonlyArray<{ value: ZoneType; label: string }> = [
  { value: "VENUE", label: "Venue (Root)" },
  { value: "BUILDING", label: "Building" },
  { value: "FLOOR", label: "Floor" },
  { value: "ROOM", label: "Room" },
  { value: "AREA", label: "Area" },
];

const zoneFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Zone name is required.")
    .max(200, "Zone name must be 200 characters or fewer."),
  zone_type: z.enum(["VENUE", "BUILDING", "FLOOR", "ROOM", "AREA"]),
  parent_zone_id: z.string().optional(),
  description: z
    .string()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional(),
});

type ZoneFormValues = z.infer<typeof zoneFormSchema>;

function collectDescendantIds(
  targetId: string,
  nodes: ZoneWithChildren[]
): Set<string> {
  const excluded = new Set<string>();

  function addSubtree(node: ZoneWithChildren) {
    excluded.add(node.id);
    for (const child of node.children) {
      addSubtree(child);
    }
  }

  function findNode(list: ZoneWithChildren[]) {
    for (const node of list) {
      if (node.id === targetId) {
        addSubtree(node);
        return;
      }
      if (node.children.length > 0) {
        findNode(node.children);
      }
    }
  }

  findNode(nodes);
  excluded.add(targetId);
  return excluded;
}

export interface ZoneFormDialogProps {
  open: boolean;
  onClose: () => void;
  eventId: string;
  zonesTree: ZoneWithChildren[];
  flatZones: ZoneResponse[];
  editingZone?: ZoneResponse | null;
  defaultParentZoneId?: string | null;
}

export function ZoneFormDialog({
  open,
  onClose,
  eventId,
  zonesTree,
  flatZones,
  editingZone,
  defaultParentZoneId,
}: ZoneFormDialogProps) {
  const isEditing = Boolean(editingZone);
  const isFirstZone = !isEditing && flatZones.length === 0;

  const createZone = useCreateZone(eventId);
  const updateZone = useUpdateZone(eventId);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [parentRequiredError, setParentRequiredError] = useState<string | null>(
    null
  );

  const excludedParentIds = useMemo(() => {
    if (!editingZone) return new Set<string>();
    return collectDescendantIds(editingZone.id, zonesTree);
  }, [editingZone, zonesTree]);

  const parentOptions = useMemo(() => {
    const validParents = flatZones.filter(
      (zone) => !excludedParentIds.has(zone.id)
    );
    return validParents.map((zone) => ({
      value: zone.id,
      label: `${zone.name} (${zone.zone_type})`,
    }));
  }, [flatZones, excludedParentIds]);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ZoneFormValues>({
    resolver: zodResolver(zoneFormSchema),
    defaultValues: {
      name: "",
      zone_type: "VENUE",
      parent_zone_id: "",
      description: "",
    },
  });

  const watchedZoneType = watch("zone_type");

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    setParentRequiredError(null);

    if (editingZone) {
      reset({
        name: editingZone.name,
        zone_type: editingZone.zone_type,
        parent_zone_id: editingZone.parent_zone_id ?? "",
        description: editingZone.description ?? "",
      });
    } else if (isFirstZone) {
      reset({
        name: "",
        zone_type: "VENUE",
        parent_zone_id: "",
        description: "",
      });
    } else {
      reset({
        name: "",
        zone_type: defaultParentZoneId ? "BUILDING" : "VENUE",
        parent_zone_id: defaultParentZoneId ?? "",
        description: "",
      });
    }
  }, [open, editingZone, isFirstZone, defaultParentZoneId, reset]);

  const onSubmit = async (values: ZoneFormValues) => {
    setSubmitError(null);
    setParentRequiredError(null);

    const parentId = values.parent_zone_id?.trim() || null;

    if (values.zone_type !== "VENUE" && !parentId) {
      setParentRequiredError(
        `A ${values.zone_type} zone must be placed inside an existing parent zone.`
      );
      return;
    }

    try {
      if (isEditing && editingZone) {
        await updateZone.mutateAsync({
          zoneId: editingZone.id,
          data: {
            name: values.name.trim(),
            zone_type: values.zone_type,
            parent_zone_id: parentId,
            description: values.description?.trim()
              ? values.description.trim()
              : null,
          },
        });
        toast.success("Zone updated.");
      } else {
        await createZone.mutateAsync({
          name: values.name.trim(),
          zone_type: values.zone_type,
          parent_zone_id: parentId,
          description: values.description?.trim()
            ? values.description.trim()
            : null,
        });
        toast.success("Zone created.");
      }
      onClose();
    } catch (error) {
      setSubmitError(parseApiError(error).message);
    }
  };

  const isPending = isSubmitting || createZone.isPending || updateZone.isPending;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit Zone" : "Add Zone"}
      description={
        isFirstZone
          ? "The first zone in an event must be a root Venue."
          : "Organize venue spaces into up to 5 hierarchy levels: Venue, Building, Floor, Room, Area."
      }
      size="md"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" form="zone-form" loading={isPending}>
            {isEditing ? "Save Zone" : "Create Zone"}
          </Button>
        </>
      }
    >
      {submitError ? (
        <div
          role="alert"
          className="mb-4 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-3 text-sm text-[var(--status-fail-fg)]"
        >
          {submitError}
        </div>
      ) : null}

      <form
        id="zone-form"
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        <Input
          label="Zone Name"
          required
          placeholder="Main Convention Hall"
          error={errors.name?.message}
          {...register("name")}
        />

        <Select
          label="Zone Type"
          required
          options={
            isFirstZone
              ? [{ value: "VENUE", label: "Venue (Root)" }]
              : [...ZONE_TYPES]
          }
          disabled={isFirstZone}
          helperText={
            isFirstZone
              ? "Only VENUE zones can be root zones without a parent."
              : undefined
          }
          error={errors.zone_type?.message}
          {...register("zone_type")}
        />

        {!isFirstZone ? (
          <Select
            label="Parent Zone"
            required={watchedZoneType !== "VENUE"}
            placeholder={
              watchedZoneType === "VENUE"
                ? "None (Root Venue)"
                : "Select a parent zone..."
            }
            options={parentOptions}
            helperText={
              watchedZoneType === "VENUE"
                ? "Optional for Venue zones. Leave empty for a root zone."
                : "Required for Building, Floor, Room, and Area zones."
            }
            error={parentRequiredError ?? errors.parent_zone_id?.message}
            {...register("parent_zone_id")}
          />
        ) : null}

        <Textarea
          label="Description"
          rows={3}
          placeholder="Optional entrance notes, floor level, or landmark details."
          error={errors.description?.message}
          {...register("description")}
        />
      </form>
    </Dialog>
  );
}
