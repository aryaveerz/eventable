import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AlertCircle, Megaphone, RefreshCw, Send } from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { parseApiError } from "@/lib/errors";
import { formatDateTime } from "@/lib/formatters";
import { useOrgVolunteers } from "@/features/requirements/useRequirements";
import {
  useEventVolunteerMessages,
  useSendVolunteerMessage,
  type MessagePriority,
} from "./useVolunteerMessages";

export interface EventVolunteerMessagesPanelProps {
  eventId: string;
}

const QUICK_INSTRUCTIONS: readonly string[] = [
  "Close the main entrance gate for 5 minutes",
  "Open the accessible gate immediately",
  "Half-close the entrance and guide wheelchair attendees",
  "Assist attendee at the registration desk",
];

export function EventVolunteerMessagesPanel({
  eventId,
}: EventVolunteerMessagesPanelProps) {
  const volunteersQuery = useOrgVolunteers(true);
  const messagesQuery = useEventVolunteerMessages(eventId);
  const sendMutation = useSendVolunteerMessage(eventId);

  const [volunteerId, setVolunteerId] = useState("");
  const [zoneLabel, setZoneLabel] = useState("");
  const [priority, setPriority] = useState<MessagePriority>("NORMAL");
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const volunteers = volunteersQuery.data ?? [];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!volunteerId) {
      setFormError("Please select a volunteer to message.");
      return;
    }
    if (message.trim().length < 2) {
      setFormError("Please enter an instruction for the volunteer.");
      return;
    }

    try {
      await sendMutation.mutateAsync({
        volunteer_id: volunteerId,
        zone_label: zoneLabel.trim() || null,
        priority,
        message: message.trim(),
      });
      setMessage("");
      toast.success("Instruction sent to volunteer.");
    } catch (err) {
      setFormError(parseApiError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
          <Megaphone className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <span>Send Direct Instruction to Volunteer</span>
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Dispatch real-time operational instructions (such as opening or closing
          gates) directly to a volunteer&apos;s dashboard.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] px-3 py-2 text-sm text-[var(--status-fail-fg)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Select
              id="instruction-volunteer"
              label="Volunteer"
              value={volunteerId}
              onChange={(e) => setVolunteerId(e.target.value)}
              options={[
                { value: "", label: "Select a volunteer..." },
                ...volunteers.map((v) => ({
                  value: v.id,
                  label: v.full_name ? `${v.full_name} (${v.email})` : v.email,
                })),
              ]}
            />

            <Input
              label="Zone / Post (optional)"
              placeholder="e.g. Main Entrance Gate"
              value={zoneLabel}
              onChange={(e) => setZoneLabel(e.target.value)}
            />

            <Select
              id="instruction-priority"
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as MessagePriority)}
              options={[
                { value: "NORMAL", label: "Normal" },
                { value: "URGENT", label: "Urgent" },
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Quick presets
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_INSTRUCTIONS.map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setMessage(preset)}
                >
                  {preset}
                </Button>
              ))}
            </div>
          </div>

          <Textarea
            label="Instruction message"
            rows={3}
            placeholder="e.g. Close the main entrance gate for 5 minutes while VIP shuttle arrives."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            disabled={sendMutation.isPending}
          />

          <div className="flex justify-end">
            <Button type="submit" loading={sendMutation.isPending}>
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Send Instruction</span>
            </Button>
          </div>
        </form>
      </section>

      <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)]">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Sent Instructions
          </h3>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => void messagesQuery.refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        </div>

        {messagesQuery.isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton variant="line" className="h-12 w-full" />
            <Skeleton variant="line" className="h-12 w-full" />
          </div>
        ) : !messagesQuery.data || messagesQuery.data.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Megaphone}
              title="No instructions sent yet"
              description="Send a direct instruction above to notify a volunteer at their post."
            />
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-default)]">
            {messagesQuery.data.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {item.volunteer_name || item.volunteer_email || "Volunteer"}
                    </span>
                    {item.zone_label ? (
                      <Badge variant="neutral">{item.zone_label}</Badge>
                    ) : null}
                    {item.priority === "URGENT" ? (
                      <Badge variant="fail">URGENT</Badge>
                    ) : null}
                  </div>
                  <p className="text-sm text-[var(--text-primary)]">{item.message}</p>
                  {item.volunteer_reply ? (
                    <p className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]">
                      <span className="font-semibold">Volunteer reply: </span>
                      {item.volunteer_reply}
                    </p>
                  ) : null}
                  <p className="text-xs text-[var(--text-muted)]">
                    Sent {formatDateTime(item.created_at)}
                  </p>
                </div>
                <Badge
                  variant={
                    item.status === "DONE"
                      ? "pass"
                      : item.status === "ACKNOWLEDGED"
                        ? "info"
                        : "warn"
                  }
                >
                  {item.status}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
