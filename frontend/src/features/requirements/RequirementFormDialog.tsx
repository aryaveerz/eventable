import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { AlertCircle } from "lucide-react";
import { Button, Dialog, Input, Select } from "@/components/ui";
import {
  PILLAR_META,
  PILLAR_ORDER,
  REQUIREMENT_TYPES_BY_PILLAR,
  formatRequirementType,
} from "@/lib/constants";
import { parseApiError } from "@/lib/errors";
import type {
  AccessibilityPillar,
  RequirementCriticality,
  RequirementWithDetails,
  TargetValue,
} from "@/lib/types";
import {
  useCreateRequirement,
  useEventZones,
  useUpdateRequirement,
} from "./useRequirements";

export interface RequirementFormDialogProps {
  open: boolean;
  onClose: () => void;
  eventId: string;
  requirement?: RequirementWithDetails | null;
  defaultPillar?: AccessibilityPillar;
}

const CRITICALITY_OPTIONS: Array<{
  value: RequirementCriticality;
  label: string;
  hint: string;
}> = [
  {
    value: "REQUIRED",
    label: "Required",
    hint: "Mandatory for safe, compliant access. Failures create critical issues.",
  },
  {
    value: "IMPORTANT",
    label: "Important",
    hint: "High-impact usability feature for attendees with disabilities.",
  },
  {
    value: "RECOMMENDED",
    label: "Recommended",
    hint: "Best-practice enhancement that improves overall comfort.",
  },
];

export function RequirementFormDialog({
  open,
  onClose,
  eventId,
  requirement,
  defaultPillar = "VENUE",
}: RequirementFormDialogProps) {
  const isEditing = Boolean(requirement);
  const { data: zones = [], isLoading: zonesLoading } = useEventZones(eventId);
  const createMutation = useCreateRequirement(eventId);
  const updateMutation = useUpdateRequirement(eventId);

  const [pillar, setPillar] = useState<AccessibilityPillar>(defaultPillar);
  const [requirementType, setRequirementType] = useState<string>(
    REQUIREMENT_TYPES_BY_PILLAR[defaultPillar][0] ?? "",
  );
  const [zoneId, setZoneId] = useState<string>("");
  const [targetMode, setTargetMode] = useState<"boolean" | "number">("boolean");
  const [booleanTarget, setBooleanTarget] = useState<boolean>(true);
  const [numberTarget, setNumberTarget] = useState<string>("1");
  const [criticality, setCriticality] =
    useState<RequirementCriticality>("REQUIRED");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);

    if (requirement) {
      setPillar(requirement.pillar);
      setRequirementType(requirement.requirement_type);
      setZoneId(requirement.zone_id);
      if (requirement.target_value.type === "number") {
        setTargetMode("number");
        setNumberTarget(String(requirement.target_value.value));
        setBooleanTarget(true);
      } else {
        setTargetMode("boolean");
        setBooleanTarget(requirement.target_value.value);
        setNumberTarget("1");
      }
      setCriticality(requirement.criticality);
    } else {
      const initialPillar = defaultPillar;
      setPillar(initialPillar);
      setRequirementType(REQUIREMENT_TYPES_BY_PILLAR[initialPillar][0] ?? "");
      setZoneId(zones[0]?.id ?? "");
      setTargetMode("boolean");
      setBooleanTarget(true);
      setNumberTarget("1");
      setCriticality("REQUIRED");
    }
  }, [open, requirement, defaultPillar, zones]);

  const handlePillarChange = (nextPillar: AccessibilityPillar) => {
    setPillar(nextPillar);
    const validTypes = REQUIREMENT_TYPES_BY_PILLAR[nextPillar];
    setRequirementType(validTypes[0] ?? "");
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!requirementType) {
      setFormError("Please select a requirement type.");
      return;
    }

    if (!isEditing && !zoneId) {
      setFormError("Please select a zone for this requirement.");
      return;
    }

    let targetValue: TargetValue;
    if (targetMode === "boolean") {
      targetValue = { type: "boolean", value: booleanTarget };
    } else {
      const parsedNumber = Number(numberTarget);
      if (!Number.isFinite(parsedNumber) || parsedNumber < 1) {
        setFormError("Target count must be a number of 1 or greater.");
        return;
      }
      targetValue = { type: "number", value: Math.floor(parsedNumber) };
    }

    try {
      if (isEditing && requirement) {
        await updateMutation.mutateAsync({
          requirementId: requirement.id,
          data: {
            requirement_type: requirementType,
            target_value: targetValue,
            criticality,
          },
        });
        toast.success("Requirement updated.");
      } else {
        await createMutation.mutateAsync({
          pillar,
          requirement_type: requirementType,
          target_value: targetValue,
          criticality,
          zone_id: zoneId,
        });
        toast.success("Requirement added.");
      }
      onClose();
    } catch (err) {
      setFormError(parseApiError(err).message);
    }
  };

  const typeOptions = REQUIREMENT_TYPES_BY_PILLAR[pillar].map((typeKey) => ({
    value: typeKey,
    label: formatRequirementType(typeKey),
  }));

  const selectedCriticalityHint =
    CRITICALITY_OPTIONS.find((item) => item.value === criticality)?.hint ?? "";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit Requirement" : "Add Requirement"}
      description={
        isEditing
          ? "Update the requirement specification, target, or criticality."
          : "Define an accessibility check for a specific pillar and zone."
      }
      size="lg"
      isDirty={isPending}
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
          <Button
            type="submit"
            form="requirement-form"
            loading={isPending}
            disabled={!isEditing && zones.length === 0}
          >
            {isEditing ? "Save Changes" : "Add Requirement"}
          </Button>
        </>
      }
    >
      <form
        id="requirement-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-3 text-sm text-[var(--status-fail-fg)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        {!isEditing && !zonesLoading && zones.length === 0 ? (
          <div className="rounded-md border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-3 text-sm text-[var(--status-warn-fg)]">
            This event has no zones yet.{" "}
            <Link
              to={`/admin/events/${eventId}?tab=zones`}
              onClick={onClose}
              className="font-semibold underline hover:opacity-80"
            >
              Create a venue zone first
            </Link>{" "}
            before adding requirements.
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Accessibility Pillar"
            required
            disabled={isEditing}
            value={pillar}
            onChange={(e) =>
              handlePillarChange(e.target.value as AccessibilityPillar)
            }
            options={PILLAR_ORDER.map((key) => ({
              value: key,
              label: PILLAR_META[key].label,
            }))}
            helperText={
              isEditing
                ? "Pillar cannot be changed after creation."
                : undefined
            }
          />

          <Select
            label="Requirement Type"
            required
            value={requirementType}
            onChange={(e) => setRequirementType(e.target.value)}
            options={typeOptions}
          />
        </div>

        <Select
          label="Zone"
          required
          disabled={isEditing || zones.length === 0}
          value={zoneId}
          onChange={(e) => setZoneId(e.target.value)}
          placeholder="Select a zone"
          options={zones.map((z) => ({
            value: z.id,
            label: `${z.name} (${z.zone_type})`,
          }))}
          helperText={
            isEditing ? "Zone cannot be changed after creation." : undefined
          }
        />

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-[var(--text-primary)]">
            Target Type
          </span>
          <div
            role="group"
            aria-label="Target value type"
            className="grid grid-cols-2 gap-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1"
          >
            <button
              type="button"
              onClick={() => setTargetMode("boolean")}
              aria-pressed={targetMode === "boolean"}
              className={[
                "min-h-[40px] rounded px-3 py-1.5 text-sm font-medium transition-colors",
                targetMode === "boolean"
                  ? "bg-white text-[var(--text-primary)] shadow-xs border border-[var(--border-default)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
              ].join(" ")}
            >
              Yes / No (Boolean)
            </button>
            <button
              type="button"
              onClick={() => setTargetMode("number")}
              aria-pressed={targetMode === "number"}
              className={[
                "min-h-[40px] rounded px-3 py-1.5 text-sm font-medium transition-colors",
                targetMode === "number"
                  ? "bg-white text-[var(--text-primary)] shadow-xs border border-[var(--border-default)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
              ].join(" ")}
            >
              Count (Number)
            </button>
          </div>

          {targetMode === "boolean" ? (
            <div className="mt-1 flex items-center gap-3 rounded-md border border-[var(--border-default)] px-3 py-2.5">
              <input
                id="target-boolean-checkbox"
                type="checkbox"
                checked={booleanTarget}
                onChange={(e) => setBooleanTarget(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]"
              />
              <label
                htmlFor="target-boolean-checkbox"
                className="text-sm text-[var(--text-primary)]"
              >
                Required (Yes) - this feature must be present and usable
              </label>
            </div>
          ) : (
            <Input
              label="Minimum Required Count"
              type="number"
              min={1}
              step={1}
              required
              value={numberTarget}
              onChange={(e) => setNumberTarget(e.target.value)}
              helperText="Enter the minimum number of accessible units or spaces required."
            />
          )}
        </div>

        <Select
          label="Criticality"
          required
          value={criticality}
          onChange={(e) =>
            setCriticality(e.target.value as RequirementCriticality)
          }
          options={CRITICALITY_OPTIONS.map((opt) => ({
            value: opt.value,
            label: opt.label,
          }))}
          helperText={selectedCriticalityHint}
        />
      </form>
    </Dialog>
  );
}
