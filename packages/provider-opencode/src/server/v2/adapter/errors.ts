import * as Schema from "effect/Schema";
import * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";

// OpenCode's claude-agent reports a spent Claude plan as provider.unknown with Claude's own text.
export const claudeUsageLimit = (message: string | undefined) =>
  message !== undefined && /^You've hit your [^\n·]*\blimit\b/.test(message)
    ? { resetAt: /\bResets at (\d{4}-\d\d-\d\dT[\d:.]+Z)\.?\s*$/.exec(message)?.[1] ?? null }
    : undefined;

// OpenCode types an empty balance as provider.quota too, but it answers
// that with HTTP 402 and it never resets. Usage windows and budgets are 429.
export const isUsageLimit = (error: {
  readonly type: string;
  readonly status?: number | undefined;
  readonly message: string;
}) =>
  (error.type === "provider.quota" && error.status !== 402) ||
  error.type === "provider.rate-limit" ||
  claudeUsageLimit(error.message) !== undefined;

export const LOST_BACKGROUND =
  "Simplcode lost its connection to OpenCode while this subagent ran, so its result is not shown.";

// Other failures may still have admitted the prompt.
export const CLEAR_PROMPT_REJECTIONS: ReadonlySet<string> = new Set([
  "InvalidRequestError",
  "ConflictError",
  "UnauthorizedError",
  "CommandNotFoundError",
  "SkillNotFoundError",
]);

export const OPENCODE_2_STILL_STOPPING =
  "OpenCode is still stopping the previous turn. Send the message again in a moment.";

export const isProviderAdapterError = Schema.is(ProviderAdapter.ProviderAdapterError);
