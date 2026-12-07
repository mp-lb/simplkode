import type { ProviderFailure } from "@mp-lb/simplkode-contracts";
import type { ProviderTerminalEvent } from "../runOwnedSubagents.ts";
import type { RunExecutionContext } from "../runExecutionContext.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";

export type FailedTerminalEventBuilder = (
  failure: ProviderFailure,
  failureItemOrdinal: number,
) => ProviderTerminalEvent;

/** Builds the failed terminal a run gets when the engine ends it itself. */
export function failedTerminalEventBuilder(
  idAllocator: RunExecutionContext["idAllocator"],
  input: RunExecutionServiceStartRootRunInput,
): FailedTerminalEventBuilder {
  const failedProviderTurnId =
    input.attempt.providerTurnId ??
    idAllocator.derive.providerTurn({
      driver: input.providerThread.driver,
      nativeTurnId: `failed:${input.attempt.id}`,
    });
  const makeFailedTerminalEvent = (
    failure: ProviderFailure,
    failureItemOrdinal: number,
  ): ProviderTerminalEvent => ({
    type: "turn.terminal",
    driver: input.providerThread.driver,
    providerThreadId: input.providerThread.id,
    providerTurnId: failedProviderTurnId,
    runOrdinal: input.run.ordinal,
    failureItemOrdinal,
    status: "failed",
    failure,
    threadDisposition: "reusable",
  });
  return makeFailedTerminalEvent;
}
