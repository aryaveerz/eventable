import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button, Drawer, Input, Select, Textarea } from "@/components/ui";
import { parseApiError } from "@/lib/errors";
import { CURATED_STATES } from "@/lib/states";
import type { EventResponse } from "@/lib/types";
import { useCreateEvent, useUpdateEvent } from "./useEvents";

const COMMON_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Kolkata",
  "Asia/Tokyo",
  "Australia/Sydney",
];

const eventFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Title must be at least 3 characters.")
      .max(200, "Title must be 200 characters or fewer."),
    description: z
      .string()
      .max(5000, "Description must be 5000 characters or fewer.")
      .optional(),
    location: z
      .string()
      .trim()
      .min(3, "Location must be at least 3 characters.")
      .max(500, "Location must be 500 characters or fewer."),
    state: z.string().trim().max(120).optional(),
    poster_url: z.string().trim().optional(),
    terms_and_conditions: z.string().max(10000).optional(),
    accept_reviews: z.boolean(),
    map_url: z.string().trim().max(1000).optional(),
    latitude: z.string().trim().optional(),
    longitude: z.string().trim().optional(),
    start_date: z.string().min(1, "Start date and time are required."),
    end_date: z.string().min(1, "End date and time are required."),
    timezone: z.string().trim().min(1, "Timezone is required."),
  })
  .refine(
    (data) => {
      const start = new Date(data.start_date).getTime();
      const end = new Date(data.end_date).getTime();
      if (Number.isNaN(start) || Number.isNaN(end)) return false;
      return end >= start;
    },
    {
      message: "End date must be on or after the start date.",
      path: ["end_date"],
    }
  );

type EventFormValues = z.infer<typeof eventFormSchema>;

function getDefaultTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function toDatetimeLocalValue(isoString?: string | null): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export interface EventFormDrawerProps {
  open: boolean;
  onClose: () => void;
  event?: EventResponse | null;
  onSuccess?: (savedEvent: EventResponse) => void;
}

export function EventFormDrawer({
  open,
  onClose,
  event,
  onSuccess,
}: EventFormDrawerProps) {
  const isEditing = Boolean(event);
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent(event?.id ?? "");

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const defaultTimezone = useMemo(() => getDefaultTimezone(), []);

  const timezoneOptions = useMemo(() => {
    const set = new Set<string>([
      defaultTimezone,
      ...(event?.timezone ? [event.timezone] : []),
      ...COMMON_TIMEZONES,
    ]);
    return Array.from(set).map((tz) => ({ value: tz, label: tz }));
  }, [defaultTimezone, event?.timezone]);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: "",
      description: "",
      location: "",
      state: "",
      poster_url: "",
      terms_and_conditions: "",
      accept_reviews: true,
      map_url: "",
      latitude: "",
      longitude: "",
      start_date: "",
      end_date: "",
      timezone: defaultTimezone,
    },
  });

  const posterPreviewUrl = watch("poster_url");

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    setShowDiscardConfirm(false);

    if (event) {
      reset({
        title: event.title,
        description: event.description ?? "",
        location: event.location,
        state: event.state ?? "",
        poster_url: event.poster_url ?? "",
        terms_and_conditions: event.terms_and_conditions ?? "",
        accept_reviews: event.accept_reviews ?? true,
        map_url: event.map_url ?? "",
        latitude: event.latitude !== null && event.latitude !== undefined ? String(event.latitude) : "",
        longitude: event.longitude !== null && event.longitude !== undefined ? String(event.longitude) : "",
        start_date: toDatetimeLocalValue(event.start_date),
        end_date: toDatetimeLocalValue(event.end_date),
        timezone: event.timezone || defaultTimezone,
      });
    } else {
      reset({
        title: "",
        description: "",
        location: "",
        state: "",
        poster_url: "",
        terms_and_conditions: "",
        accept_reviews: true,
        map_url: "",
        latitude: "",
        longitude: "",
        start_date: "",
        end_date: "",
        timezone: defaultTimezone,
      });
    }
  }, [open, event, defaultTimezone, reset]);

  const handleRequestClose = () => {
    if (isDirty && !isSubmitting) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  };

  const handleDiscardChanges = () => {
    setShowDiscardConfirm(false);
    reset();
    onClose();
  };

  const onSubmit = async (values: EventFormValues) => {
    setSubmitError(null);

    const latNum = values.latitude ? Number(values.latitude) : null;
    const lngNum = values.longitude ? Number(values.longitude) : null;
    const payload = {
      title: values.title.trim(),
      description: values.description?.trim() ? values.description.trim() : null,
      location: values.location.trim(),
      ...(values.state?.trim() ? { state: values.state.trim() } : {}),
      ...(values.poster_url?.trim() ? { poster_url: values.poster_url.trim() } : {}),
      ...(values.terms_and_conditions?.trim()
        ? { terms_and_conditions: values.terms_and_conditions.trim() }
        : {}),
      ...(values.accept_reviews === false ? { accept_reviews: false } : {}),
      ...(values.map_url?.trim() ? { map_url: values.map_url.trim() } : {}),
      ...(latNum !== null && Number.isFinite(latNum) ? { latitude: latNum } : {}),
      ...(lngNum !== null && Number.isFinite(lngNum) ? { longitude: lngNum } : {}),
      start_date: new Date(values.start_date).toISOString(),
      end_date: new Date(values.end_date).toISOString(),
      timezone: values.timezone.trim(),
    };

    try {
      const saved = isEditing
        ? await updateEvent.mutateAsync(payload)
        : await createEvent.mutateAsync(payload);
      toast.success(isEditing ? "Event updated." : "Draft event created.");
      reset();
      onSuccess?.(saved);
      onClose();
    } catch (error) {
      setSubmitError(parseApiError(error).message);
    }
  };

  const isPending =
    isSubmitting || createEvent.isPending || updateEvent.isPending;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit Event" : "Create Event"}
      description={
        isEditing
          ? "Update event details. Changes are saved immediately."
          : "New events start in DRAFT status and remain hidden from the public directory until published."
      }
      isDirty={isDirty && !isPending}
      onDirtyCloseAttempt={() => setShowDiscardConfirm(true)}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={isPending}
            onClick={handleRequestClose}
          >
            Cancel
          </Button>
          <Button type="submit" form="event-form" loading={isPending}>
            {isEditing ? "Save Changes" : "Create Draft Event"}
          </Button>
        </>
      }
    >
      {showDiscardConfirm ? (
        <div
          role="alert"
          className="mb-4 rounded-md border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-4 text-sm text-[var(--status-warn-fg)]"
        >
          <p className="font-semibold">Discard unsaved changes?</p>
          <p className="mt-1">
            You have unsaved edits in this form. Closing now will discard them.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setShowDiscardConfirm(false)}
            >
              Keep Editing
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              onClick={handleDiscardChanges}
            >
              Discard Changes
            </Button>
          </div>
        </div>
      ) : null}

      {submitError ? (
        <div
          role="alert"
          className="mb-4 rounded-md border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-3 text-sm text-[var(--status-fail-fg)]"
        >
          {submitError}
        </div>
      ) : null}

      <form
        id="event-form"
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        <Input
          label="Event Title"
          required
          placeholder="Annual Accessibility Summit 2026"
          error={errors.title?.message}
          {...register("title")}
        />

        <Input
          label="Location"
          required
          placeholder="JECC Sitapura, Jaipur, Rajasthan"
          error={errors.location?.message}
          {...register("location")}
        />

        <Select
          label="State / Region"
          options={[
            { value: "", label: "Select state or region..." },
            ...CURATED_STATES.map((st) => ({ value: st, label: st })),
          ]}
          {...register("state")}
        />

        <div className="space-y-2">
          <Input
            label="Event Poster Image URL (optional)"
            placeholder="https://example.com/concert-poster.jpg"
            {...register("poster_url")}
          />
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]">
              <span>Upload poster image</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === "string") {
                      setValue("poster_url", reader.result, { shouldDirty: true });
                    }
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            {posterPreviewUrl ? (
              <img
                src={posterPreviewUrl}
                alt="Event poster preview"
                className="h-12 w-20 rounded border border-[var(--border-default)] object-cover"
              />
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Start Date and Time"
            type="datetime-local"
            required
            error={errors.start_date?.message}
            {...register("start_date")}
          />

          <Input
            label="End Date and Time"
            type="datetime-local"
            required
            error={errors.end_date?.message}
            {...register("end_date")}
          />
        </div>

        <Select
          label="Timezone"
          required
          options={timezoneOptions}
          error={errors.timezone?.message}
          {...register("timezone")}
        />

        <Textarea
          label="Description"
          rows={4}
          placeholder="Describe the event, key accessibility goals, and attendee arrival details."
          error={errors.description?.message}
          {...register("description")}
        />

        <div className="space-y-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Google Maps Venue Pin
            </p>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                if (typeof navigator !== "undefined" && navigator.geolocation) {
                  navigator.geolocation.getCurrentPosition((pos) => {
                    const lat = pos.coords.latitude.toFixed(6);
                    const lng = pos.coords.longitude.toFixed(6);
                    setValue("latitude", lat, { shouldDirty: true });
                    setValue("longitude", lng, { shouldDirty: true });
                    setValue(
                      "map_url",
                      `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
                      { shouldDirty: true }
                    );
                  });
                }
              }}
            >
              Use Current Location
            </Button>
          </div>
          <Input
            label="Google Maps Link (optional)"
            placeholder="https://www.google.com/maps/search/?api=1&query=26.7824,75.8266"
            {...register("map_url")}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Latitude"
              placeholder="26.7824"
              {...register("latitude")}
            />
            <Input
              label="Longitude"
              placeholder="75.8266"
              {...register("longitude")}
            />
          </div>
        </div>

        <Textarea
          label="Terms and Conditions (optional)"
          rows={3}
          placeholder="Entry rules, accessible pass pickup guidelines, and venue policies."
          {...register("terms_and_conditions")}
        />

        <label className="flex cursor-pointer items-center gap-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[var(--accent)]"
            {...register("accept_reviews")}
          />
          <span>
            Accept user reviews (show review & rating section on public event page)
          </span>
        </label>
      </form>
    </Drawer>
  );
}
