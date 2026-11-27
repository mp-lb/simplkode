import type { ToolEntry } from "@mp-lb/simplcode-sessions";

/** A tool entry's status from the engine's turn item status. */
export const toToolStatus = (status: string): ToolEntry["status"] =>
  status === "failed" || status === "cancelled" || status === "interrupted"
    ? "failed"
    : status === "completed"
      ? "done"
      : "running";
