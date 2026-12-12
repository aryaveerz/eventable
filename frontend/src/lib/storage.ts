import type { VerificationResult } from "./types";

const TOKEN_KEY = "eventable_token";
const VERIFY_DRAFT_PREFIX = "eventable_verify_draft_";

export interface VerificationDraft {
  result: VerificationResult;
  notes: string;
  photo_url: string;
  updated_at: string;
}

export function getToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function clearToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

function getDraftKey(assignmentId: string): string {
  return `${VERIFY_DRAFT_PREFIX}${assignmentId}`;
}

export function getVerificationDraft(assignmentId: string): VerificationDraft | null {
  try {
    const raw = window.localStorage.getItem(getDraftKey(assignmentId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VerificationDraft>;
    if (!parsed || typeof parsed !== "object" || typeof parsed.result !== "string") {
      return null;
    }
    return {
      result: parsed.result as VerificationResult,
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
      photo_url: typeof parsed.photo_url === "string" ? parsed.photo_url : "",
      updated_at: typeof parsed.updated_at === "string" ? parsed.updated_at : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveVerificationDraft(
  assignmentId: string,
  draft: Omit<VerificationDraft, "updated_at">
): void {
  try {
    const payload: VerificationDraft = {
      ...draft,
      updated_at: new Date().toISOString(),
    };
    window.localStorage.setItem(getDraftKey(assignmentId), JSON.stringify(payload));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function clearVerificationDraft(assignmentId: string): void {
  try {
    window.localStorage.removeItem(getDraftKey(assignmentId));
  } catch {
    // Ignore storage access errors.
  }
}
