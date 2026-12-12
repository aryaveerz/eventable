import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Download,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  Input,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { parseApiError } from "@/lib/errors";
import { formatDateTime } from "@/lib/formatters";
import {
  useAdminVolunteerFormStatus,
  useCreateVolunteersBulk,
  useEventVolunteerApplications,
  useRejectVolunteerApplication,
  useSelectVolunteerApplication,
  useUpdateVolunteerFormConfig,
  type VolunteerApplicationResponse,
} from "./useVolunteerApplications";

export interface EventVolunteerApplicationsTabProps {
  eventId: string;
  eventTitle: string;
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function buildDurationValue(hours: number): string {
  const future = new Date(Date.now() + hours * 3600 * 1000);
  return toDatetimeLocalValue(future.toISOString());
}

function generateVolunteerPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < 12; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

const DURATION_PRESETS: ReadonlyArray<{ label: string; hours: number }> = [
  { label: "24 hours", hours: 24 },
  { label: "3 days", hours: 72 },
  { label: "7 days", hours: 168 },
  { label: "14 days", hours: 336 },
];

export function EventVolunteerApplicationsTab({
  eventId,
  eventTitle,
}: EventVolunteerApplicationsTabProps) {
  const formQuery = useAdminVolunteerFormStatus(eventId);
  const appsQuery = useEventVolunteerApplications(eventId);
  const updateConfig = useUpdateVolunteerFormConfig(eventId);
  const selectApplicant = useSelectVolunteerApplication(eventId);
  const rejectApplicant = useRejectVolunteerApplication(eventId);
  const createBulk = useCreateVolunteersBulk();

  const [isOpen, setIsOpen] = useState(false);
  const [closesAtLocal, setClosesAtLocal] = useState("");
  const [selectingApp, setSelectingApp] =
    useState<VolunteerApplicationResponse | null>(null);
  const [password, setPassword] = useState("");
  const [selectError, setSelectError] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkIssued, setBulkIssued] = useState<
    Array<{ name: string; email: string; password: string }>
  >([]);
  const [issuedInfo, setIssuedInfo] = useState<{
    name: string;
    email: string;
    password: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (formQuery.data) {
      setIsOpen(formQuery.data.is_open);
      setClosesAtLocal(toDatetimeLocalValue(formQuery.data.closes_at));
    }
  }, [formQuery.data]);

  const handleSaveWindow = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const closesAtIso = closesAtLocal
        ? new Date(closesAtLocal).toISOString()
        : null;
      await updateConfig.mutateAsync({
        is_open: isOpen,
        closes_at: closesAtIso,
      });
      toast.success(
        isOpen
          ? "Volunteer application form is now open."
          : "Volunteer application form is closed."
      );
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  };

  const handleSelectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectingApp) return;
    setSelectError(null);

    if (password.length < 8) {
      setSelectError("Temporary password must be at least 8 characters.");
      return;
    }

    try {
      await selectApplicant.mutateAsync({
        applicationId: selectingApp.id,
        password,
      });
      setIssuedInfo({
        name: selectingApp.full_name,
        email: selectingApp.email,
        password,
      });
      setCopied(false);
      setSelectingApp(null);
      setPassword("");
      toast.success(
        `Selected ${selectingApp.full_name} and created volunteer login credentials.`
      );
    } catch (err) {
      setSelectError(parseApiError(err).message);
    }
  };

  const handleReject = async (app: VolunteerApplicationResponse) => {
    try {
      await rejectApplicant.mutateAsync(app.id);
      toast.success(`Marked ${app.full_name} as rejected.`);
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  };

  const handleBulkCreate = async (e: FormEvent) => {
    e.preventDefault();
    setBulkError(null);

    const lines = bulkText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setBulkError("Enter at least one volunteer (e.g. Priya Sharma, priya@example.com).");
      return;
    }

    const parsed: Array<{ full_name: string; email: string; password: string }> = [];
    for (const line of lines) {
      const parts = line.split(",").map((p) => p.trim());
      if (parts.length === 1 && parts[0].includes("@")) {
        parsed.push({
          full_name: parts[0].split("@")[0],
          email: parts[0],
          password: generateVolunteerPassword(),
        });
      } else if (parts.length >= 2 && parts[1].includes("@")) {
        parsed.push({
          full_name: parts[0] || parts[1].split("@")[0],
          email: parts[1],
          password: parts[2] && parts[2].length >= 8 ? parts[2] : generateVolunteerPassword(),
        });
      } else {
        setBulkError(`Invalid line: "${line}". Use "Full Name, email@example.com".`);
        return;
      }
    }

    try {
      await createBulk.mutateAsync(parsed);
      setBulkIssued(
        parsed.map((item) => ({
          name: item.full_name,
          email: item.email,
          password: item.password,
        }))
      );
      setBulkOpen(false);
      setBulkText("");
      toast.success(`Created ${parsed.length} volunteer account(s) with credentials.`);
    } catch (err) {
      setBulkError(parseApiError(err).message);
    }
  };

  const handleDownloadCsv = () => {
    if (bulkIssued.length === 0) return;
    const loginUrl = `http://localhost:5175/login?event=${eventId}`;
    const rows = [
      ["Name", "Email", "Password", "Volunteer Login URL"].join(","),
      ...bulkIssued.map((row) =>
        [
          `"${row.name.replace(/"/g, '""')}"`,
          row.email,
          row.password,
          loginUrl,
        ].join(",")
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `volunteers-${eventId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyInvite = async () => {
    if (!issuedInfo) return;
    const volunteerLoginUrl = `http://localhost:5175/login?event=${eventId}`;
    const body = [
      `Hello ${issuedInfo.name},`,
      ``,
      `You have been selected as an Accessibility Volunteer for ${eventTitle}!`,
      `Sign in to your Volunteer Dashboard here: ${volunteerLoginUrl}`,
      `Email: ${issuedInfo.email}`,
      `Temporary Password: ${issuedInfo.password}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      toast.success("Email invitation and credentials copied.");
    } catch {
      toast.error("Unable to copy automatically.");
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
              <Clock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>Volunteer Application Window</span>
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Open a public volunteer application form for this event and choose when
              it closes automatically.
            </p>
          </div>
          {formQuery.data ? (
            <Badge
              variant={
                formQuery.data.is_accepting_applications ? "pass" : "neutral"
              }
            >
              {formQuery.data.is_accepting_applications ? "Accepting" : "Closed"}
            </Badge>
          ) : null}
        </div>

        <form onSubmit={handleSaveWindow} className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={isOpen}
                onChange={(e) => setIsOpen(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Open volunteer application form on public event page</span>
            </label>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Application duration presets
            </p>
            <div className="flex flex-wrap gap-2">
              {DURATION_PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setIsOpen(true);
                    setClosesAtLocal(buildDurationValue(preset.hours));
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <div className="w-full max-w-xs">
              <Input
                label="Closes at (optional)"
                type="datetime-local"
                value={closesAtLocal}
                onChange={(e) => setClosesAtLocal(e.target.value)}
              />
            </div>
            <Button type="submit" loading={updateConfig.isPending}>
              Save Application Window
            </Button>
          </div>
        </form>
      </section>

      {issuedInfo ? (
        <section
          role="status"
          className="rounded-lg border border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] p-4 text-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-[var(--status-pass-fg)]">
                Volunteer selected and credentials ready
              </p>
              <p className="mt-1 text-[var(--text-primary)]">
                Email <span className="font-data">{issuedInfo.email}</span> with
                password <span className="font-data">{issuedInfo.password}</span> and
                the Volunteer Portal link{" "}
                <span className="font-data">
                  http://localhost:5175/login?event={eventId}
                </span>
                .
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void handleCopyInvite()}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copied ? "Copied email" : "Copy email & link"}</span>
            </Button>
          </div>
        </section>
      ) : null}

      {bulkIssued.length > 0 ? (
        <section className="rounded-lg border border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-[var(--status-pass-fg)]">
                Generated credentials for {bulkIssued.length} volunteer(s)
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Send each volunteer their email, password, and login link:{" "}
                <span className="font-data">
                  http://localhost:5175/login?event={eventId}
                </span>
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleDownloadCsv}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download CSV</span>
            </Button>
          </div>
          <div className="mt-3 overflow-x-auto rounded border border-[var(--border-default)] bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Password</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {bulkIssued.map((item) => (
                  <tr key={item.email}>
                    <td className="px-3 py-2 font-medium">{item.name}</td>
                    <td className="font-data px-3 py-2">{item.email}</td>
                    <td className="font-data px-3 py-2">{item.password}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Volunteer Applications
            </h2>
            <Badge variant="neutral">{appsQuery.data?.length ?? 0}</Badge>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setBulkError(null);
              setBulkOpen(true);
            }}
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create Account for Volunteers</span>
          </Button>
        </div>

        {appsQuery.isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton variant="line" className="h-12 w-full" />
            <Skeleton variant="line" className="h-12 w-full" />
          </div>
        ) : appsQuery.isError ? (
          <div className="p-6">
            <EmptyState
              icon={AlertCircle}
              title="Unable to load applications"
              description={parseApiError(appsQuery.error).message}
            />
          </div>
        ) : !appsQuery.data || appsQuery.data.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Users}
              title="No volunteer applications yet"
              description="Once you open the volunteer application form, applicants from the public event page will appear here for selection."
            />
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-default)]">
            {appsQuery.data.map((app) => (
              <div
                key={app.id}
                className="flex flex-wrap items-start justify-between gap-4 px-5 py-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {app.full_name}
                    </span>
                    <Badge
                      variant={
                        app.status === "SELECTED"
                          ? "pass"
                          : app.status === "REJECTED"
                            ? "fail"
                            : "warn"
                      }
                    >
                      {app.status}
                    </Badge>
                  </div>
                  <p className="font-data text-xs text-[var(--text-secondary)]">
                    {app.email}
                    {app.phone ? ` · ${app.phone}` : ""}
                  </p>
                  {app.availability_notes ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {app.availability_notes}
                    </p>
                  ) : null}
                  <p className="text-xs text-[var(--text-muted)]">
                    Applied {formatDateTime(app.created_at)}
                  </p>
                </div>

                {app.status === "PENDING" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setSelectingApp(app);
                        setPassword("");
                        setSelectError(null);
                      }}
                    >
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Select & Issue Credentials</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={rejectApplicant.isPending}
                      onClick={() => void handleReject(app)}
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reject</span>
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      <Dialog
        open={Boolean(selectingApp)}
        onClose={() => setSelectingApp(null)}
        title="Select Volunteer & Create Credentials"
        description={
          selectingApp
            ? `Create Volunteer Portal login credentials for ${selectingApp.full_name} (${selectingApp.email}).`
            : undefined
        }
        size="sm"
      >
        <form onSubmit={handleSelectSubmit} className="space-y-4">
          {selectError ? (
            <div
              role="alert"
              className="rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] px-3 py-2 text-sm text-[var(--status-fail-fg)]"
            >
              {selectError}
            </div>
          ) : null}

          <Input
            label="Temporary password"
            type="password"
            required
            minLength={8}
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={selectApplicant.isPending}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSelectingApp(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={selectApplicant.isPending}>
              Create & Select
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Create Account for Volunteers"
        description="Paste one volunteer per line (Full Name, email@example.com). Passwords are generated automatically so you can send credentials to each volunteer."
        size="md"
      >
        <form onSubmit={handleBulkCreate} className="space-y-4">
          {bulkError ? (
            <div
              role="alert"
              className="rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] px-3 py-2 text-sm text-[var(--status-fail-fg)]"
            >
              {bulkError}
            </div>
          ) : null}

          <Textarea
            label="Volunteers (Full Name, email@example.com)"
            rows={6}
            placeholder={"Priya Sharma, priya@example.com\nRohan Patel, rohan@example.com"}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            disabled={createBulk.isPending}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setBulkOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={createBulk.isPending}>
              Generate Volunteer Accounts
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
