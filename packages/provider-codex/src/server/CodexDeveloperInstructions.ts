// Modified from T3 Code: Codex gets simplkode's tool guidance and runtime instructions. T3's
// browser, device and agent feedback blocks are gone with those features.
import type { V2TurnStartParams__AdditionalContextEntry } from "@mp-lb/simplkode-effect-codex-app-server/schema";
import { ORCHESTRATION_INSTRUCTIONS } from "@mp-lb/simplkode-provider-core/server/orchestrationInstructions";
import { buildRuntimeInstructions } from "@mp-lb/simplkode-provider-core/server/runtimeInstructions";

/** Codex silently truncates additionalContext values over 1,000 tokens, counted as UTF-8 bytes / 4. */
export const CODEX_ADDITIONAL_CONTEXT_VALUE_MAX_BYTES = 4_000;

export interface CodexRuntimeInfo {
  readonly model: string;
  readonly modelName?: string | undefined;
  readonly reasoningEffort?: string | undefined;
}

/** Keep this outside collaboration mode; model-catalog mode text overrides client developer_instructions. */
export function buildCodexAdditionalContext(
  runtime: CodexRuntimeInfo,
  hasOrchestrationMcp = true,
): Record<string, V2TurnStartParams__AdditionalContextEntry> {
  // Codex emits entries in key order.
  return {
    ...(hasOrchestrationMcp
      ? {
          simplkode_orchestration: {
            kind: "application",
            value: ORCHESTRATION_INSTRUCTIONS.trim(),
          },
        }
      : {}),
    simplkode_runtime: {
      kind: "application",
      value: buildRuntimeInstructions({ harness: "Codex", ...runtime }),
    },
  };
}
