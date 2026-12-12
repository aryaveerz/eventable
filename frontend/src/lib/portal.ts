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
