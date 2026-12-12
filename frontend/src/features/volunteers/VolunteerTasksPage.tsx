import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  History,
  MapPin,
  Megaphone,
  Play,
  Target,
} from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  Select,
  Skeleton,
  StatusPill,
  Tabs,
  type TabItem,
} from "@/components/ui";
import { PILLAR_META, formatRequirementType } from "@/lib/constants";
import { parseApiError } from "@/lib/errors";
import { formatDateTime, formatPercent, formatTargetValue } from "@/lib/formatters";
import type { AssignmentWithDetails } from "@/lib/types";
import { VerificationHistoryDrawer } from "./VerificationHistoryDrawer";
import { VerifyCheckDrawer } from "./VerifyCheckDrawer";
import { useMyTasks, useStartAssignment } from "./useVolunteer";
import {
  useMyVolunteerMessages,
  useUpdateVolunteerMessageStatus,
} from "./useVolunteerMessages";

type TaskTabId = "assigned" | "in_progress" | "completed";

function filterTasksByEvent(
  list: AssignmentWithDetails[],
  eventFilter: string,
): AssignmentWithDetails[] {
  if (eventFilter === "ALL") return list;
  return list.filter((item) => item.event_id === eventFilter);
}

export function VolunteerTasksPage() {
  const [activeTab, setActiveTab] = useState<TaskTabId>("assigned");
  const [eventFilter, setEventFilter] = useState<string>("ALL");
  const [verifyTarget, setVerifyTarget] =
    useState<AssignmentWithDetails | null>(null);
  const [historyTarget, setHistoryTarget] =
    useState<AssignmentWithDetails | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const { data, isLoading, error } = useMyTasks();
  const startMutation = useStartAssignment();
  const messagesQuery = useMyVolunteerMessages();
  const updateMessageStatus = useUpdateVolunteerMessageStatus();

  const activeInstructions = useMemo(
    () => (messagesQuery.data ?? []).filter((m) => m.status !== "DONE"),
    [messagesQuery.data],
  );

  const eventOptions = useMemo(() => {
    if (!data) return [];
    const seen = new Map<string, string>();
    for (const item of [
      ...data.assigned,
      ...data.in_progress,
      ...data.completed,
    ]) {
      if (!seen.has(item.event_id)) {
        seen.set(item.event_id, item.event_title);
      }
    }
    return Array.from(seen.entries()).map(([id, title]) => ({
      value: id,
      label: title,
    }));
  }, [data]);

  const assignedList = useMemo(
    () => filterTasksByEvent(data?.assigned ?? [], eventFilter),
    [data, eventFilter],
  );
  const inProgressList = useMemo(
    () => filterTasksByEvent(data?.in_progress ?? [], eventFilter),
    [data, eventFilter],
  );
  const completedList = useMemo(
    () => filterTasksByEvent(data?.completed ?? [], eventFilter),
    [data, eventFilter],
  );

  const handleStartCheck = async (task: AssignmentWithDetails) => {
    setStartingId(task.id);
    try {
      await startMutation.mutateAsync(task.id);
      toast.success("Check started. Moved to In Progress.");
      setActiveTab("in_progress");
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setStartingId(null);
    }
  };

  const renderTaskList = (
    tasks: AssignmentWithDetails[],
    mode: TaskTabId,
    emptyTitle: string,
    emptyDescription: string,
  ) => {
    if (tasks.length === 0) {
      return (
        <EmptyState
          icon={ClipboardCheck}
          title={emptyTitle}
          description={emptyDescription}
        />
      );
    }

    return (
      <div className="flex flex-col gap-3">
        {tasks.map((task) => {
          const isStarting =
            startingId === task.id && startMutation.isPending;

          return (
            <article
              key={task.id}
              className="rounded-lg border border-[#E2E8F0] bg-white p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="neutral">
                  {PILLAR_META[task.requirement_pillar].label}
                </Badge>
                <StatusPill status={task.requirement_criticality} />
              </div>

              <h2 className="mt-2.5 text-[16px] font-semibold leading-snug text-[#0F172A]">
                {formatRequirementType(task.requirement_type)}
              </h2>

              <div className="mt-3 flex flex-col gap-1.5 text-sm text-[#334155]">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-[#334155]" aria-hidden="true" />
                  <span>
                    {task.zone_name} ({task.zone_type})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 shrink-0 text-[#334155]" aria-hidden="true" />
                  <span>{task.event_title}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 shrink-0 text-[#334155]" aria-hidden="true" />
                  <span className="font-data text-xs font-medium text-[#0F172A]">
                    {formatTargetValue(task.requirement_target_value)}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                {mode === "assigned" ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      loading={isStarting}
                      leftIcon={<Play className="h-4 w-4" />}
                      onClick={() => void handleStartCheck(task)}
                      className="min-h-[48px] w-full sm:w-auto"
                    >
                      Start Check
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      leftIcon={<CheckCircle2 className="h-4 w-4" />}
                      onClick={() => setVerifyTarget(task)}
                      className="min-h-[48px] w-full sm:w-auto"
                    >
                      Submit Check
                    </Button>
                  </>
                ) : null}

                {mode === "in_progress" ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    onClick={() => setVerifyTarget(task)}
                    className="min-h-[48px] w-full sm:w-auto"
                  >
                    Submit Check
                  </Button>
                ) : null}

                {mode === "completed" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="lg"
                    leftIcon={<History className="h-4 w-4" />}
                    onClick={() => setHistoryTarget(task)}
                    className="min-h-[48px] w-full border border-[var(--border-default)] sm:w-auto"
                  >
                    View History
                  </Button>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-6">
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-4 text-sm text-[var(--status-fail-fg)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{parseApiError(error).message}</span>
        </div>
      </div>
    );
  }

  const totalTasks = data?.total_tasks ?? 0;
  const completedCount = data?.completed.length ?? 0;
  const pendingCount = data?.pending_tasks ?? 0;
  const completionPct =
    totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  const tabItems: TabItem[] = [
    {
      id: "assigned",
      label: "Assigned",
      count: assignedList.length,
      content: renderTaskList(
        assignedList,
        "assigned",
        "No newly assigned checks",
        "Checks assigned to you by an organizer will appear here.",
      ),
    },
    {
      id: "in_progress",
      label: "In Progress",
      count: inProgressList.length,
      content: renderTaskList(
        inProgressList,
        "in_progress",
        "No checks in progress",
        "Tap Start Check on an assigned item when you begin inspecting it.",
      ),
    },
    {
      id: "completed",
      label: "Completed",
      count: completedList.length,
      content: renderTaskList(
        completedList,
        "completed",
        "No completed checks yet",
        "Submitted verifications will appear here with their full history.",
      ),
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6">
      {activeInstructions.length > 0 ? (
        <section
          aria-label="Live organizer instructions"
          className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#1E3A8A]">
              <Megaphone className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
              <span>Live Organizer Instructions</span>
            </h2>
            <Badge variant="info">{activeInstructions.length} active</Badge>
          </div>
          <div className="mt-3 space-y-2.5">
            {activeInstructions.map((inst) => (
              <div
                key={inst.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-[#DBEAFE] bg-white p-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {inst.priority === "URGENT" ? (
                      <Badge variant="fail">URGENT</Badge>
                    ) : null}
                    {inst.zone_label ? (
                      <Badge variant="neutral">{inst.zone_label}</Badge>
                    ) : null}
                    {inst.event_title ? (
                      <span className="text-xs font-medium text-[#475569]">
                        {inst.event_title}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm font-medium text-[#0F172A]">
                    {inst.message}
                  </p>
                  {inst.volunteer_reply ? (
                    <p className="rounded bg-[#F8FAFC] px-2.5 py-1 text-xs text-[#334155]">
                      Your reply: {inst.volunteer_reply}
                    </p>
                  ) : null}
                  <p className="text-xs text-[#64748B]">
                    {formatDateTime(inst.created_at)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      aria-label={`Reply to instruction ${inst.id}`}
                      placeholder="Reply to organizer (e.g. Gate closed, ramp clear)"
                      value={replyDrafts[inst.id] ?? ""}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [inst.id]: e.target.value,
                        }))
                      }
                      className="min-h-[34px] flex-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs text-[#0F172A] placeholder:text-[#64748B]"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={
                        updateMessageStatus.isPending ||
                        !(replyDrafts[inst.id] ?? "").trim()
                      }
                      onClick={() => {
                        const reply = (replyDrafts[inst.id] ?? "").trim();
                        if (!reply) return;
                        void updateMessageStatus
                          .mutateAsync({
                            messageId: inst.id,
                            status:
                              inst.status === "UNREAD"
                                ? "ACKNOWLEDGED"
                                : "DONE",
                            volunteer_reply: reply,
                          })
                          .then(() => {
                            setReplyDrafts((prev) => ({
                              ...prev,
                              [inst.id]: "",
                            }));
                            toast.success("Reply sent to organizer.");
                          });
                      }}
                    >
                      Send Reply
                    </Button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {inst.status === "UNREAD" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={updateMessageStatus.isPending}
                      onClick={() =>
                        void updateMessageStatus.mutateAsync({
                          messageId: inst.id,
                          status: "ACKNOWLEDGED",
                        })
                      }
                    >
                      Acknowledge
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    disabled={updateMessageStatus.isPending}
                    onClick={() =>
                      void updateMessageStatus.mutateAsync({
                        messageId: inst.id,
                        status: "DONE",
                      })
                    }
                  >
                    Mark Done
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
              My Assigned Checks
            </h1>
            <p className="font-data mt-1 text-sm font-medium text-[#334155]">
              {pendingCount} pending · {completedCount} completed · {totalTasks} total
            </p>
          </div>
          <span className="font-data w-fit rounded-md border border-[#E2E8F0] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold text-[#0F172A]">
            {formatPercent(completionPct)} done
          </span>
        </div>

        <div
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]"
          role="progressbar"
          aria-valuenow={completionPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Overall check completion"
        >
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-200"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </section>

      {eventOptions.length > 1 ? (
        <Select
          label="Filter by event"
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          options={[
            { value: "ALL", label: "All Events" },
            ...eventOptions,
          ]}
        />
      ) : null}

      <Tabs
        items={tabItems}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as TaskTabId)}
        ariaLabel="Volunteer check queues"
      />

      <VerifyCheckDrawer
        open={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        assignment={verifyTarget}
      />

      <VerificationHistoryDrawer
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        requirementId={historyTarget?.requirement_id ?? null}
        requirementLabel={
          historyTarget
            ? formatRequirementType(historyTarget.requirement_type)
            : undefined
        }
      />
    </div>
  );
}
