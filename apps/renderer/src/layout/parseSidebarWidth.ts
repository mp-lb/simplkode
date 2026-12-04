import { sidebarWidth } from "./sidebarWidth"

/** Parses a stored sidebar width in pixels, falling back to the default when invalid. */
export function parseSidebarWidth(raw: string | null): number {
  if (raw === null) return sidebarWidth.default

  try {
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === "number" &&
      Number.isFinite(parsed) &&
      parsed >= sidebarWidth.min
      ? Math.round(parsed)
      : sidebarWidth.default
  } catch {
    return sidebarWidth.default
  }
}
