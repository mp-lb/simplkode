import type { ToolEntry } from "@mp-lb/simplcode-sessions"

/** How a subagent's status reads on its timeline item, as T3 Code shows it. */
export const subagentStatus: Record<
  ToolEntry["status"],
  { label: string; dotClass: string }
> = {
  running: { label: "Running", dotClass: "bg-sky-500" },
  done: { label: "Completed", dotClass: "bg-emerald-500" },
  failed: { label: "Failed", dotClass: "bg-destructive" },
}
