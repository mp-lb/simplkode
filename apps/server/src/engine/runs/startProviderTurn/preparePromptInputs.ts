import * as Effect from "effect/Effect";
import { withMessageSenderNote } from "@mp-lb/simplcode-contracts";
import {
  DEFAULT_HANDOFF_TOKEN_CAP,
  handoffTokenCapConfig,
} from "@mp-lb/simplcode-provider-core/server/handoffBudget";
import { isSlashCommandMessage } from "../../providerSessions/ContextHandoffDelivery.ts";
import {
  cohortWasStopped,
  isRestartNoteContinuation,
  pendingRestartCancelledBackgroundWork,
  pendingStoppedDelegatedTasks,
  restartCancelledBackgroundWorkNote,
  stoppedDelegatedTasksNote,
} from "../../recovery/RestartBackgroundNote.ts";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { PromptInputs, StartingRun } from "./turnStartState.ts";

/**
 * Builds the user's text and the restart note telling the agent about background work a restart
 * or a Stop ended, and reads the handoff token cap.
 */
export const makePreparePromptInputs = (ctx: TurnStartContext) => {
  const { projectionStore } = ctx;
  return Effect.fnUntraced(function* (starting: StartingRun) {
    const { projection, run, providerMessage } = starting;
    const userText = withMessageSenderNote(providerMessage, providerMessage.text);
    const slashCommand = isSlashCommandMessage(providerMessage);
    // The provider turn marks cancellation work delivered; restart continuations use their own text or resume natively.
    const noteContinuation = isRestartNoteContinuation(
      run,
      projection.runs,
      projection.providerTurns,
      projection.attempts,
    );
    let compactionMessageIdSet: ReadonlySet<string> | undefined;
    const compactionMessageIds = () =>
      (compactionMessageIdSet ??= new Set(
        projection.messages.filter(isSlashCommandMessage).map((candidate) => candidate.id),
      ));
    const restartCancelledWork = pendingRestartCancelledBackgroundWork({
      runs: projection.runs,
      providerTurns: projection.providerTurns,
      compactionMessageIds,
      run,
      attempts: projection.attempts,
    });
    // The turn start context omits settled tasks, so read them only after a Stop disposed some.
    // A failed read fails the start: a turn that ran without the note would count as telling it.
    const stoppedRunIds = projection.runs
      .filter(
        (source) => source.providerThreadId === run.providerThreadId && cohortWasStopped(source),
      )
      .map((source) => source.id);
    const stoppedTasks =
      stoppedRunIds.length === 0 || compactionMessageIds().has(run.userMessageId)
        ? []
        : pendingStoppedDelegatedTasks({
            providerThreadId: run.providerThreadId,
            runs: projection.runs,
            providerTurns: projection.providerTurns,
            attempts: projection.attempts,
            compactionMessageIds: compactionMessageIds(),
            subagents: (yield* projectionStore.getThreadRecords(
              projection.thread.id,
              ["subagents"],
              { subagentRunIds: stoppedRunIds },
            )).subagents,
          });
    const restartNote = [
      restartCancelledWork.length === 0
        ? ""
        : restartCancelledBackgroundWorkNote(restartCancelledWork),
      stoppedTasks.length === 0 ? "" : stoppedDelegatedTasksNote(stoppedTasks),
    ]
      .filter((part) => part !== "")
      .join("\n\n");
    const tokenCap = yield* handoffTokenCapConfig.pipe(
      Effect.orElseSucceed(() => DEFAULT_HANDOFF_TOKEN_CAP),
    );
    return {
      userText,
      slashCommand,
      noteContinuation,
      restartNote,
      tokenCap,
    } satisfies PromptInputs;
  });
};
