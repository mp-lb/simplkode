// Modified from T3 Code: simplkode ships the Claude, OpenCode and Antigravity drivers, and the quick
// chat providers' (OpenAI, Anthropic and OpenRouter).
import { AntigravityDriver, type AntigravityDriverEnv } from "@mp-lb/simplkode-provider-antigravity/server";
import { ClaudeDriver, type ClaudeDriverEnv } from "@mp-lb/simplkode-provider-claude/server";
import { OpenCodeDriver, type OpenCodeDriverEnv } from "@mp-lb/simplkode-provider-opencode/server";
import type { AnyProviderDriver } from "@mp-lb/simplkode-provider-core/server/driver";
import { quickChatDrivers, type QuickChatDriverEnv } from "@mp-lb/simplkode-provider-quickchat/server";

export type BuiltInDriversEnv =
  | AntigravityDriverEnv
  | ClaudeDriverEnv
  | OpenCodeDriverEnv
  | QuickChatDriverEnv;

export const BUILT_IN_DRIVERS: ReadonlyArray<AnyProviderDriver<BuiltInDriversEnv>> = [
  ClaudeDriver,
  OpenCodeDriver,
  AntigravityDriver,
  ...quickChatDrivers,
];
