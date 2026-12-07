/** The operating systems simplkode knows how to work with. */
export type Platform = "macos" | "linux" | "windows";

/** A platform's name, for the user. */
export const platformNames: Record<Platform, string> = {
  macos: "macOS",
  linux: "Linux",
  windows: "Windows",
};
