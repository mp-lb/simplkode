import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { ProviderTurn } from "@mp-lb/simplcode-contracts";
import type { makeFinalRunEvents } from "../finalRunEvents.ts";
import {
  childTurnsContinue,
  emptyOpenRunOwnedSubagentProjection,
  isRunOwnedSubagentTerminalStatus,
  type ProviderTerminalEvent,
} from "../runOwnedSubagents.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import type { RootRunState } from "./RootRunState.ts";
import { RunExecutionIngestError } from "./RunExecutionIngestError.ts";

/** Writes the root run's final events once, from the terminal its provider turn reported. */
export const makeFinalizeRootRun = (finalRunEvents: ReturnType<typeof makeFinalRunEvents>) => {
  const { writeFinalRunEvents } = finalRunEvents;
  const finalizeRootRun = Effect.fn("RunExecutionService.finalizeRootRun")(function* (
    input: RunExecutionServiceStartRootRunInput,
    state: RootRunState,
    terminal: ProviderTerminalEvent,
    abandonedProviderTurn?: ProviderTurn,
  ) {
    const { latestProviderThread, openRunOwnedSubagents, rootRunFinalized } = state;
    if (yield* Ref.get(rootRunFinalized)) {
      return;
    }
    const providerThread = yield* Ref.get(latestProviderThread);
    const openSubagents = yield* Ref.get(openRunOwnedSubagents);
    const writeTerminal = Effect.fnUntraced(
      function* (settledTerminal: ProviderTerminalEvent) {
        const restoredHandoffs =
          settledTerminal.promptDropped === true &&
          input.loadDroppedInlineHandoffs !== undefined
            ? yield* input.loadDroppedInlineHandoffs()
            : undefined;
        return yield* writeFinalRunEvents({
          run: input.run,
          rootNode: input.rootNode,
          checkpointScope: input.checkpointScope,
          providerThread,
          attempt: input.attempt,
          ...(input.shouldFinalizeRun === undefined
            ? {}
            : {
                shouldFinalizeRun: input.shouldFinalizeRun,
                // Stop may commit between the ownership read and this
                // terminal write. Gate the events and checkpoint together.
                writeIfRunCurrent: {
                  activeAttemptId: input.attempt.id,
                  expectedStatus: "running" as const,
                  unlessInterruptRequested: settledTerminal !== terminal,
                },
              }),
          ...(input.hasUnpairedRunInterruptRequest === undefined
            ? {}
            : {
                hasUnpairedRunInterruptRequest: input.hasUnpairedRunInterruptRequest,
              }),
          ...(input.loadRunInterruptReason === undefined
            ? {}
            : { loadRunInterruptReason: input.loadRunInterruptReason }),
          openRunOwnedSubagents: openSubagents,
          openRunOwnedSubagentsTerminal: terminal,
          ...(abandonedProviderTurn === undefined ? {} : { abandonedProviderTurn }),
          ...(restoredHandoffs === undefined ? {} : { restoredHandoffs }),
          terminal: settledTerminal,
          failureItemPersisted: settledTerminal.status === "failed",
        });
      },
      (effect) =>
        effect.pipe(
          Effect.mapError(
            (cause) => new RunExecutionIngestError({ runId: input.run.id, cause }),
          ),
        ),
    );
    yield* writeTerminal(terminal);
    if (isRunOwnedSubagentTerminalStatus(terminal.status) && !childTurnsContinue(terminal)) {
      yield* Ref.set(openRunOwnedSubagents, emptyOpenRunOwnedSubagentProjection());
      state.idleFlushClosed = true;
    }
    yield* Ref.set(rootRunFinalized, true);
  });
  return { finalizeRootRun };
};
