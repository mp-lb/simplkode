import type { ProviderInstallState } from "@mp-lb/simplcode-contracts";

/** What an Antigravity install is doing, for the user, or null when it's at rest. */
export const installProgress = (state: ProviderInstallState): string | null => {
  switch (state.phase) {
    case "downloading": {
      const percent =
        state.totalBytes && state.totalBytes > 0
          ? ` (${Math.floor((state.downloadedBytes / state.totalBytes) * 100)}%)`
          : "";
      return `Downloading Antigravity${percent}…`;
    }
    case "extracting":
      return "Unpacking Antigravity…";
    case "verifying":
      return "Checking Antigravity runs…";
    default:
      return null;
  }
};
