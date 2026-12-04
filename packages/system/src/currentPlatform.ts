import type { Platform } from "./Platform.ts";

/** The platform this process runs on, or null for one Simplcode doesn't support. */
export const currentPlatform = (): Platform | null => {
  switch (process.platform) {
    case "darwin":
      return "macos";
    case "linux":
      return "linux";
    case "win32":
      return "windows";
    default:
      return null;
  }
};
