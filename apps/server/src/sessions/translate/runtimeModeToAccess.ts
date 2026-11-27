import type { Access } from "@mp-lb/simplcode-sessions";
import type { RuntimeMode } from "@mp-lb/simplcode-contracts";

const accessLevels = {
  "approval-required": "ask",
  "auto-accept-edits": "edits",
  auto: "auto",
  "full-access": "full",
} as const satisfies Record<RuntimeMode, Access>;

/** The access level for one of the engine's runtime modes. */
export const runtimeModeToAccess = (mode: RuntimeMode): Access =>
  accessLevels[mode];
