// Modified from T3 Code: Simplcode ships the Claude, OpenCode and Antigravity drivers.
import { AntigravityDriver, type AntigravityDriverEnv } from "@mp-lb/simplcode-provider-antigravity/server";
import { ClaudeDriver, type ClaudeDriverEnv } from "@mp-lb/simplcode-provider-claude/server";
import { OpenCodeDriver, type OpenCodeDriverEnv } from "@mp-lb/simplcode-provider-opencode/server";
import type { AnyProviderDriver } from "@mp-lb/simplcode-provider-core/server/driver";

export type BuiltInDriversEnv =
  | AntigravityDriverEnv
  | ClaudeDriverEnv
  | OpenCodeDriverEnv;

export const BUILT_IN_DRIVERS: ReadonlyArray<AnyProviderDriver<BuiltInDriversEnv>> = [
  ClaudeDriver,
  OpenCodeDriver,
  AntigravityDriver,
];
