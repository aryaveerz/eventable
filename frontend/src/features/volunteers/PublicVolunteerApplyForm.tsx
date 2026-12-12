import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Clock, UserPlus } from "lucide-react";
import { Button, Input, Skeleton, Textarea } from "@/components/ui";
import { parseApiError } from "@/lib/errors";
import { formatDateTime } from "@/lib/formatters";
import {
  usePublicVolunteerFormStatus,
  useSubmitVolunteerApplication,
} from "./useVolunteerApplications";

export interface PublicVolunteerApplyFormProps {
  eventId: string;
  eventTitle: string;
}

export function PublicVolunteerApplyForm({
  eventId,
  eventTitle,
}: PublicVolunteerApplyFormProps) {
  const statusQuery = usePublicVolunteerFormStatus(eventId);
  const submitMutation = useSubmitVolunteerApplication(eventId);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  if (statusQuery.isLoading) {
    return (
      <div className="space-y-3 rounded-lg border border-[#E2E8F0] bg-white p-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton lines={2} />
      </div>
    );
  }

  const formStatus = statusQuery.data;
  if (!formStatus || !formStatus.is_accepting_applications) {
    return (
      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center">
        <Clock className="mx-auto h-8 w-8 text-[#64748B]" aria-hidden="true" />
        <h3 className="mt-3 text-base font-semibold text-[#0F172A]">
          Volunteer applications are closed
        </h3>
        <p className="mt-1 text-sm text-[#475569]">
          {formStatus?.closes_at
            ? `The application window for ${eventTitle} closed on ${formatDateTime(formStatus.closes_at)}.`
            : `Organizers are not currently accepting volunteer applications for ${eventTitle}.`}
        </p>
      </div>
    );
  }

  if (submittedEmail) {
    return (
      <div
        role="status"
        className="rounded-lg border border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] p-6"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-pass-fg)]"
            aria-hidden="true"
          />
          <div>
            <h3 className="text-base font-semibold text-[var(--status-pass-fg)]">
              Application submitted
            </h3>
            <p className="mt-1 text-sm text-[#0F172A]">
              Thank you for applying to volunteer at {eventTitle}. If selected by
              the organizer, your Volunteer Portal login credentials will be sent to{" "}
              <span className="font-data font-medium">{submittedEmail}</span>.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (fullName.trim().length < 2) {
      setFormError("Please enter your full name.");
      return;
    }
    if (!email.trim()) {
      setFormError("Please enter a valid email address.");
      return;
    }

    try {
      await submitMutation.mutateAsync({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        availability_notes: notes.trim() || null,
      });
      setSubmittedEmail(email.trim());
    } catch (err) {
      setFormError(parseApiError(err).message);
    }
  };

  return (
    <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-[#0F172A]">
            <UserPlus className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
            <span>Apply to Volunteer</span>
          </h3>
          <p className="mt-1 text-sm text-[#475569]">
            Help verify venue, communication, seating, and facility accessibility for{" "}
            {eventTitle}.
          </p>
        </div>
        {formStatus.closes_at ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-xs font-medium text-[#1D4ED8]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Closes {formatDateTime(formStatus.closes_at)}
          </span>
        ) : null}
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] px-3.5 py-2.5 text-sm text-[var(--status-fail-fg)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Full name"
            required
            placeholder="Priya Sharma"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled={submitMutation.isPending}
          />
          <Input
            label="Email address"
            type="email"
            required
            placeholder="priya@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitMutation.isPending}
          />
        </div>

        <Input
          label="Phone number (optional)"
          type="tel"
          placeholder="+91 98765 43210"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          disabled={submitMutation.isPending}
        />

        <Textarea
          label="Availability & accessibility experience (optional)"
          placeholder="Share your availability window and any accessibility audit or event support experience..."
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={submitMutation.isPending}
        />

        <div className="flex justify-end">
          <Button type="submit" loading={submitMutation.isPending}>
            Submit Volunteer Application
          </Button>
        </div>
      </form>
    </section>
  );
}
