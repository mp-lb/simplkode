import type { WebContents } from "electron";

/**
 * Writes the window's console errors to the app's own output (the journal on
 * Linux), so a renderer error leaves a trace after the window is gone.
 */
export const logRendererErrors = (contents: WebContents) => {
  contents.on("console-message", ({ level, message, sourceId, lineNumber }) => {
    if (level !== "error") return;
    console.error(`[renderer] ${message} (${sourceId}:${lineNumber})`);
  });
};
