import * as Cause from "effect/Cause";
import type * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { RunExecutionContext } from "../runExecutionContext.ts";
import {
  cascadeTerminalizeRunOwnedSubagents,
  emptyOpenRunOwnedSubagentProjection,
  interruptLostToolCalls,
} from "../runOwnedSubagents.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import { loadTrackedWork } from "./loadTrackedWork.ts";
import type { RootRunState } from "./RootRunState.ts";

export const makeEndWorkLostAfterRootRun = (ctx: RunExecutionContext) => {
  const { eventSink, idAllocator } = ctx;
  // Subagents and tool calls that outlived the root run die with the provider runtime. Stop
  // can settle them meanwhile, so each write holds only while its stored row is unchanged.
  const endWorkLostAfterRootRun = Effect.fn("RunExecutionService.endWorkLostAfterRootRun")(
    function* (
      input: RunExecutionServiceStartRootRunInput,
      state: RootRunState,
      completedAt: DateTime.Utc,
    ) {
      const { openRootToolCalls, openRunOwnedSubagents } = state;
      const allocateEventId = () =>
        idAllocator.allocate.event({ threadId: input.run.threadId });
      const open = yield* Ref.get(openRunOwnedSubagents);
      const stored = yield* loadTrackedWork(input, state, [
        input.run.threadId,
        ...[
          ...open.subagents.values(),
          ...open.nodes.values(),
          ...open.childTurnItems.values(),
        ].map((record) => record.threadId),
      ]);
      for (const subagent of stored.subagents.values()) {
        const subagentItemId = open.turnItems.get(subagent.id)?.id;
        const subagentItem =
          subagentItemId === undefined ? undefined : stored.turnItems.get(subagentItemId);
        const events = yield* cascadeTerminalizeRunOwnedSubagents({
          run: input.run,
          open: {
            subagents: new Map([[subagent.id, subagent]]),
            turnItems: new Map(
              subagentItem?.type === "subagent" ? [[subagent.id, subagentItem]] : [],
            ),
            childTurnItems: new Map(
              [...stored.turnItems].filter(
                ([id, item]) =>
                  open.childTurnItems.has(id) && item.threadId === subagent.childThreadId,
              ),
            ),
            nodes: new Map(
              [...stored.nodes].filter(
                ([id, node]) =>
                  id === subagent.id || node.threadId === subagent.childThreadId,
              ),
            ),
            linkedChildThreadIds: new Set(
              subagent.childThreadId === null ? [] : [subagent.childThreadId],
            ),
          },
          status: "failed",
          completedAt,
          allocateEventId,
        });
        yield* eventSink.writeIfSubagentUnchanged({ expected: subagent, events });
      }
      for (const toolCall of stored.turnItems.values()) {
        if (!openRootToolCalls.has(toolCall.id)) continue;
        yield* eventSink.writeIfTurnItemUnchanged({
          expected: toolCall,
          events: yield* interruptLostToolCalls({
            run: input.run,
            toolCalls: [toolCall],
            completedAt,
            allocateEventId,
          }),
        });
      }
      yield* Ref.set(openRunOwnedSubagents, emptyOpenRunOwnedSubagentProjection());
      openRootToolCalls.clear();
    },
    (effect, input) =>
      effect.pipe(
        Effect.catchCauseIf(
          (cause) => !Cause.hasInterruptsOnly(cause),
          (cause) =>
            Effect.logWarning(
              "engine failed to end work lost with the provider runtime",
              { runId: input.run.id, cause },
            ),
        ),
      ),
  );
  return { endWorkLostAfterRootRun };
};
