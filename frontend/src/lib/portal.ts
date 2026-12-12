export type PortalMode = "all" | "user" | "admin" | "volunteer";

export function getPortalMode(): PortalMode {
  const mode = import.meta.env.MODE;
  if (mode === "user" || mode === "admin" || mode === "volunteer") {
    return mode;
  }
  if (mode === "test") {
    return "all";
  }
  return "user";
}

export function getUserPortalOrigin(): string {
  const configured = import.meta.env.VITE_USER_PORTAL_URL as string | undefined;
  if (configured?.trim()) {
    return configured.trim().replace(/\/+$/, "");
  }
  if (getPortalMode() === "admin" || getPortalMode() === "volunteer") {
    return "http://localhost:5173";
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return "http://localhost:5173";
}
