import axios from "axios";

export interface ParsedApiError {
  status: number | null;
  message: string;
  isServiceUnavailable: boolean;
}

export function parseApiError(error: unknown): ParsedApiError {
  if (!axios.isAxiosError(error)) {
    return {
      status: null,
      message: error instanceof Error ? error.message : "Unexpected error occurred.",
      isServiceUnavailable: false,
    };
  }

  const status = error.response?.status ?? null;
  const data = error.response?.data as { detail?: unknown } | undefined;

  if (status === 503) {
    return {
      status,
      message:
        typeof data?.detail === "string"
          ? data.detail
          : "This service is temporarily unavailable.",
      isServiceUnavailable: true,
    };
  }

  if (typeof data?.detail === "string") {
    return { status, message: data.detail, isServiceUnavailable: false };
  }

  if (Array.isArray(data?.detail) && data.detail.length > 0) {
    const first = data.detail[0] as { msg?: string; loc?: unknown[] };
    const lastLoc = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : undefined;
    const field =
      typeof lastLoc === "string" || typeof lastLoc === "number"
        ? String(lastLoc)
        : undefined;
    const msg = typeof first.msg === "string" ? first.msg : "Invalid request data.";
    return {
      status,
      message: field ? `${field}: ${msg}` : msg,
      isServiceUnavailable: false,
    };
  }

  if (status === 401) {
    return { status, message: "Please sign in to continue.", isServiceUnavailable: false };
  }
  if (status === 403) {
    return {
      status,
      message: "You do not have permission for this action.",
      isServiceUnavailable: false,
    };
  }
  if (status === 404) {
    return {
      status,
      message: "The requested record was not found.",
      isServiceUnavailable: false,
    };
  }

  return {
    status,
    message: error.message || "Request failed.",
    isServiceUnavailable: false,
  };
}
