import type { ProviderReplayTranscript } from "@mp-lb/simplcode-contracts";

import type { OrchestratorScenarioResult } from "../../OrchestratorScenario.ts";
import { assertGrokBackgroundBashOutput } from "../grok_background_bash/output.ts";

export function assertGrokBackgroundBashFastWakeOutput(
  result: OrchestratorScenarioResult,
  transcript: ProviderReplayTranscript,
) {
  assertGrokBackgroundBashOutput(result, transcript, "Run tock loop in background");
}
