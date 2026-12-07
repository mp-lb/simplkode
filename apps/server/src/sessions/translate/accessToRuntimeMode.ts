import type { Access } from "@mp-lb/simplkode-sessions";
import type { RuntimeMode } from "@mp-lb/simplkode-contracts";

const runtimeModes = {
  ask: "approval-required",
  edits: "auto-accept-edits",
  auto: "auto",
  full: "full-access",
} as const satisfies Record<Access, RuntimeMode>;

/** The engine's runtime mode for an access level. */
export const accessToRuntimeMode = (access: Access): RuntimeMode =>
  runtimeModes[access];
