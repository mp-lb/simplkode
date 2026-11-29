import type { ProviderReplayTranscript } from "@mp-lb/simplcode-contracts";

import type { OrchestratorScenarioResult } from "../../OrchestratorScenario.ts";
import { assertPiSettledTokenUsage } from "../simple/pi_output.ts";
import { assertMultiTurnOutput } from "./output.ts";

export function assertPiMultiTurnOutput(
  result: OrchestratorScenarioResult,
  transcript: ProviderReplayTranscript,
) {
  assertMultiTurnOutput(result, transcript);
  assertPiSettledTokenUsage(result, transcript);
}
