import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  Plus,
  UserPlus,
  Users,
} from "lucide-react";
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  Input,
  Skeleton,
} from "@/components/ui";
import { parseApiError } from "@/lib/errors";
import {
  useCreateVolunteer,
  useOrgVolunteers,
} from "@/features/requirements/useRequirements";

interface CreatedCredentials {
  fullName: string | null;
  email: string;
  password: string;
}

export function AdminVolunteersPage() {
  const { data: volunteers = [], isLoading, isError, error, refetch } = useOrgVolunteers(true);
  const createVolunteer = useCreateVolunteer();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastCreated, setLastCreated] = useState<CreatedCredentials | null>(null);
  const [copied, setCopied] = useState(false);

  const resetForm = () => {
    setFullName("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setFormError(null);
  };

  const handleOpenCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();

    if (!trimmedEmail) {
      setFormError("Please enter the volunteer's email address.");
      return;
    }
    if (password.length < 8) {
      setFormError("Password must be at least 8 characters long.");
      return;
    }

    try {
      const created = await createVolunteer.mutateAsync({
        email: trimmedEmail,
        password,
        full_name: trimmedName || null,
      });

      setLastCreated({
        fullName: created.full_name,
        email: created.email,
        password,
      });
      setCopied(false);
      toast.success(`Volunteer account created for ${created.email}.`);
      setDialogOpen(false);
      resetForm();
    } catch (err) {
      setFormError(parseApiError(err).message);
    }
  };

  const handleCopyCredentials = async () => {
    if (!lastCreated) return;
    const loginUrl =
      typeof window !== "undefined" ? `${window.location.origin}/login` : "/login";
    const text = [
      `EventAble Volunteer Login Credentials`,
      `Name: ${lastCreated.fullName ?? "Volunteer"}`,
      `Email: ${lastCreated.email}`,
      `Password: ${lastCreated.password}`,
      `Sign in at: ${loginUrl}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Volunteer credentials copied to clipboard.");
    } catch {
      toast.error("Unable to copy automatically. Please copy the details manually.");
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Volunteers
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Create volunteer accounts for selected applicants and share their login credentials.
          </p>
        </div>

        <Button type="button" onClick={handleOpenCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Volunteer</span>
        </Button>
      </div>

      {lastCreated ? (
        <section
          aria-label="Latest created volunteer credentials"
          className="rounded-lg border border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] p-4 text-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-[var(--status-pass-fg)]">
                Volunteer account ready to share
              </p>
              <p className="mt-1 text-[var(--text-primary)]">
                Send these credentials to{" "}
                <span className="font-medium">
                  {lastCreated.fullName || lastCreated.email}
                </span>{" "}
                so they can sign in directly at <code className="font-data">/login</code>.
              </p>
              <dl className="mt-2.5 grid gap-1 text-xs text-[var(--text-secondary)] sm:grid-cols-2 sm:gap-x-6">
                <div>
                  <dt className="inline font-medium text-[var(--text-primary)]">Email: </dt>
                  <dd className="font-data inline">{lastCreated.email}</dd>
                </div>
                <div>
                  <dt className="inline font-medium text-[var(--text-primary)]">Password: </dt>
                  <dd className="font-data inline">{lastCreated.password}</dd>
                </div>
              </dl>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void handleCopyCredentials()}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copied ? "Copied" : "Copy credentials"}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setLastCreated(null)}
              >
                Dismiss
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)]">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Organization Volunteers
            </h2>
          </div>
          <Badge variant="neutral">{volunteers.length}</Badge>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton variant="line" className="h-10 w-full" />
            <Skeleton variant="line" className="h-10 w-full" />
            <Skeleton variant="line" className="h-10 w-full" />
          </div>
        ) : isError ? (
          <div className="p-6">
            <EmptyState
              icon={AlertCircle}
              title="Unable to load volunteers"
              description={parseApiError(error).message}
              action={
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void refetch()}
                >
                  Retry
                </Button>
              }
            />
          </div>
        ) : volunteers.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={UserPlus}
              title="No volunteers added yet"
              description="Add volunteer accounts for selected applicants so you can assign accessibility checks and send them their login credentials."
              action={
                <Button type="button" onClick={handleOpenCreate}>
                  Add Volunteer
                </Button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-default)]">
            {volunteers.map((volunteer) => (
              <div
                key={volunteer.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {volunteer.full_name || "Unnamed Volunteer"}
                  </p>
                  <p className="font-data text-xs text-[var(--text-secondary)]">
                    {volunteer.email}
                  </p>
                </div>
                <Badge variant="info">VOLUNTEER</Badge>
              </div>
            ))}
          </div>
        )}
      </section>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Create Volunteer Account"
        description="Create credentials for a selected volunteer. They will use this email and password to sign in directly."
        size="md"
        isDirty={createVolunteer.isPending}
      >
        <form onSubmit={handleCreate} className="space-y-4" noValidate>
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] px-3 py-2 text-sm text-[var(--status-fail-fg)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <Input
            label="Volunteer name"
            type="text"
            placeholder="Priya Sharma"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled={createVolunteer.isPending}
          />

          <Input
            label="Email"
            type="email"
            required
            placeholder="volunteer@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={createVolunteer.isPending}
          />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="volunteer-password"
              className="text-sm font-medium text-[var(--text-primary)]"
            >
              Temporary password
              <span className="ml-0.5 text-[#b91c1c]" aria-hidden="true">
                *
              </span>
            </label>
            <div className="relative">
              <input
                id="volunteer-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={createVolunteer.isPending}
                className="min-h-[44px] w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] py-2 pl-3 pr-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={createVolunteer.isPending}
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={createVolunteer.isPending}>
              Create Volunteer
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
