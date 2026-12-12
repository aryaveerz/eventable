import { useRef, useState, type KeyboardEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import { CheckCircle2, Lock, Star } from "lucide-react";
import { Button, Input, Textarea } from "@/components/ui";
import { useAuthStore } from "@/features/auth/authStore";
import { parseApiError } from "@/lib/errors";
import { getPortalMode } from "@/lib/portal";
import type { FeedbackResponse } from "@/lib/types";
import { useSubmitFeedback } from "./usePublic";

const feedbackSchema = z.object({
  rating: z
    .number()
    .int()
    .min(1, "Please select a rating between 1 and 5 stars.")
    .max(5, "Rating cannot exceed 5 stars."),
  comment: z
    .string()
    .trim()
    .min(10, "Please provide at least 10 characters of feedback.")
    .max(2000, "Feedback cannot exceed 2000 characters."),
  attendee_name: z
    .string()
    .trim()
    .max(200, "Name cannot exceed 200 characters.")
    .optional(),
  attendee_email: z
    .union([
      z.literal(""),
      z.string().trim().email("Please enter a valid email address."),
    ])
    .optional(),
});

type FeedbackFormValues = z.infer<typeof feedbackSchema>;

export interface PublicFeedbackFormProps {
  eventId: string;
  eventTitle: string;
  requireAuth?: boolean;
}

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

export function PublicFeedbackForm({
  eventId,
  eventTitle,
  requireAuth = getPortalMode() === "user",
}: PublicFeedbackFormProps) {
  const user = useAuthStore((s) => s.user);
  const [hoverRating, setHoverRating] = useState(0);
  const [submittedRecord, setSubmittedRecord] =
    useState<FeedbackResponse | null>(null);
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const mutation = useSubmitFeedback(eventId);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors },
  } = useForm<FeedbackFormValues>({
    resolver: zodResolver(feedbackSchema),
    defaultValues: {
      rating: 0,
      comment: "",
      attendee_name: user?.full_name ?? "",
      attendee_email: user?.email ?? "",
    },
  });

  if (requireAuth && !user) {
    return (
      <section className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center">
        <Lock className="mx-auto h-8 w-8 text-[#1D4ED8]" aria-hidden="true" />
        <h3 className="mt-3 text-base font-semibold text-[#0F172A]">
          Sign in to post a review
        </h3>
        <p className="mt-1 text-sm text-[#475569]">
          Create a User account or sign in to submit your 1-5 star rating and
          accessibility feedback for {eventTitle}.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/login"
            className="inline-flex min-h-[40px] items-center justify-center rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            Sign in
          </Link>
          <Link
            to="/register"
            className="inline-flex min-h-[40px] items-center justify-center rounded-md bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF]"
          >
            Create User Account
          </Link>
        </div>
      </section>
    );
  }

  const selectedRating = useWatch({ control, name: "rating" }) ?? 0;
  const commentValue = useWatch({ control, name: "comment" }) ?? "";

  const selectRating = (value: number) => {
    setValue("rating", value, { shouldValidate: true, shouldDirty: true });
  };

  const handleStarKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    starValue: number
  ) => {
    let nextValue: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      nextValue = starValue < 5 ? starValue + 1 : 1;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      nextValue = starValue > 1 ? starValue - 1 : 5;
    } else if (event.key === "Home") {
      event.preventDefault();
      nextValue = 1;
    } else if (event.key === "End") {
      event.preventDefault();
      nextValue = 5;
    }

    if (nextValue !== null) {
      selectRating(nextValue);
      radioRefs.current[nextValue - 1]?.focus();
    }
  };

  const onSubmit = async (values: FeedbackFormValues) => {
    const trimmedName = values.attendee_name?.trim();
    const trimmedEmail = values.attendee_email?.trim();

    const result = await mutation.mutateAsync({
      rating: values.rating,
      comment: values.comment.trim(),
      attendee_name: trimmedName ? trimmedName : undefined,
      attendee_email: trimmedEmail ? trimmedEmail : undefined,
    });
    setSubmittedRecord(result);
  };

  const handleResetForAnother = () => {
    mutation.reset();
    reset({
      rating: 0,
      comment: "",
      attendee_name: "",
      attendee_email: "",
    });
    setHoverRating(0);
    setSubmittedRecord(null);
  };

  if (submittedRecord) {
    return (
      <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-6">
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 h-6 w-6 shrink-0 text-[#047857]"
            aria-hidden="true"
          />
          <div className="flex-1">
            <h3 className="text-base font-semibold text-[#0F172A]">
              Feedback submitted
            </h3>
            <p className="mt-1 text-sm text-[#334155]">
              Thank you for sharing your accessibility experience for{" "}
              <span className="font-medium text-[#0F172A]">{eventTitle}</span>.
              Your{" "}
              <span className="font-data font-medium text-[#0F172A]">
                {submittedRecord.rating}/5
              </span>{" "}
              review has been recorded.
            </p>
            <div className="mt-4">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleResetForAnother}
              >
                Submit another review
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const displayedRating = hoverRating || selectedRating;
  const apiErrorMessage = mutation.isError
    ? parseApiError(mutation.error).message
    : null;

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="max-w-2xl space-y-6 rounded-lg border border-[#E2E8F0] bg-white p-6"
    >
      <div>
        <h3 className="text-base font-semibold text-[#0F172A]">
          Share Anonymous Accessibility Feedback
        </h3>
        <p className="mt-1 text-sm text-[#475569]">
          No account is required. Your feedback helps organizers verify what
          worked and fix remaining barriers.
        </p>
      </div>

      <div>
        <span
          id="rating-label"
          className="block text-sm font-medium text-[#0F172A]"
        >
          Overall Accessibility Rating{" "}
          <span className="text-[#B91C1C]" aria-hidden="true">
            *
          </span>
        </span>
        <div
          role="radiogroup"
          aria-labelledby="rating-label"
          aria-invalid={errors.rating ? "true" : undefined}
          className="mt-2 inline-flex items-center gap-1.5"
          onMouseLeave={() => setHoverRating(0)}
        >
          {STAR_VALUES.map((starValue, idx) => {
            const isChecked = selectedRating === starValue;
            const isFilled = starValue <= displayedRating;
            const tabIndex =
              selectedRating > 0
                ? isChecked
                  ? 0
                  : -1
                : starValue === 1
                  ? 0
                  : -1;

            return (
              <button
                key={starValue}
                ref={(el) => {
                  radioRefs.current[idx] = el;
                }}
                type="button"
                role="radio"
                aria-checked={isChecked}
                aria-label={`${starValue} out of 5 stars`}
                tabIndex={tabIndex}
                onClick={() => selectRating(starValue)}
                onMouseEnter={() => setHoverRating(starValue)}
                onKeyDown={(e) => handleStarKeyDown(e, starValue)}
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-transparent text-[#64748B] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <Star
                  className={[
                    "h-6 w-6 transition-colors",
                    isFilled ? "text-[#D97706]" : "text-[#CBD5E1]",
                  ].join(" ")}
                  fill={isFilled ? "currentColor" : "none"}
                  aria-hidden="true"
                />
              </button>
            );
          })}
          <span className="ml-2 font-data text-sm text-[#475569]">
            {selectedRating > 0 ? `${selectedRating} / 5` : "Not rated"}
          </span>
        </div>
        {errors.rating?.message ? (
          <p role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
            {errors.rating.message}
          </p>
        ) : null}
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <label
            htmlFor="feedback-comment"
            className="text-sm font-medium text-[#0F172A]"
          >
            Accessibility Notes{" "}
            <span className="text-[#B91C1C]" aria-hidden="true">
              *
            </span>
          </label>
          <span className="font-data text-xs text-[#64748B]">
            {commentValue.length} / 2000
          </span>
        </div>
        <Textarea
          id="feedback-comment"
          rows={4}
          required
          placeholder="Describe your experience with entrances, signage, seating, restrooms, or staff assistance..."
          error={errors.comment?.message}
          {...register("comment")}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          id="feedback-name"
          label="Your Name (optional)"
          placeholder="Leave blank to stay anonymous"
          error={errors.attendee_name?.message}
          {...register("attendee_name")}
        />
        <Input
          id="feedback-email"
          type="email"
          label="Email (optional)"
          placeholder="Optional follow-up contact"
          error={errors.attendee_email?.message}
          {...register("attendee_email")}
        />
      </div>

      {apiErrorMessage ? (
        <div
          role="alert"
          className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#B91C1C]"
        >
          {apiErrorMessage}
        </div>
      ) : null}

      <div className="flex items-center justify-end pt-2">
        <Button type="submit" loading={mutation.isPending}>
          Submit Feedback
        </Button>
      </div>
    </form>
  );
}
