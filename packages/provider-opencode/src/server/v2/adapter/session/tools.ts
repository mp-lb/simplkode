import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { openCodeCommandFailed, openCodeToolTurnItem } from "../../../toolItems.ts";
import type { ActiveTurn, ThreadState } from "../sessionState.ts";
import { ref, stringField } from "../fields.ts";
import { isNativeTodoList } from "../schemas.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";
import type { OpenCode2SessionTurnItems } from "./turnItems.ts";

/** Projecting tool calls as turn items. */
export const makeOpenCode2SessionTools = (
  ctx: OpenCode2SessionInput & OpenCode2SessionThreads & OpenCode2SessionTurnItems,
) => {
  const { driver, emit, emitNode, emitTodo, itemBase, syncRosterAncestors } = ctx;
  const emitTool = Effect.fnUntraced(function* (
    state: ThreadState,
    turn: ActiveTurn,
    id: string,
    status: "running" | "completed" | "failed" | "interrupted",
    result?: {
      readonly output: string | undefined;
      readonly nativeTaskId?: string;
      readonly metadata: unknown;
      readonly files?: ReadonlyArray<{ readonly uri: string; readonly mime: string }>;
    },
  ) {
    const tool = turn.tools.get(id);
    if (tool === undefined) return;
    if (tool.name === "todowrite") {
      if (status === "running") return;
      if (status === "completed" && isNativeTodoList(result?.metadata)) {
        const projected = yield* emitTodo(state, turn, result.metadata.todos).pipe(
          Effect.as(true),
          Effect.catchTags({
            IdAllocatorAllocationError: (error) =>
              Effect.logWarning("Could not allocate an OpenCode todo list.", error).pipe(
                Effect.as(false),
              ),
          }),
        );
        if (projected) return;
      }
    }
    if (tool.name === "experimental_image_generate" && status === "completed") {
      const jobID = stringField(result?.metadata, "jobID");
      const path = stringField(result?.metadata, "path");
      const model = stringField(result?.metadata, "model");
      if (jobID !== undefined && path !== undefined && model !== undefined) {
        // Tool success acknowledges launch, not the background image's outcome.
        if (
          state.imageJobs.get(jobID)?.status !== undefined &&
          state.imageJobs.get(jobID)?.status !== "running"
        )
          return;
        if (!state.imageJobs.has(jobID))
          state.imageJobs.set(jobID, {
            turn,
            toolId: id,
            tool,
            previewed: false,
            path,
            model,
            status: "running",
          });
        status = "running";
        yield* syncRosterAncestors(state);
      }
    }
    const updatedAt = yield* DateTime.now;
    const startedAt = turn.startedAt.get(id) ?? updatedAt;
    const completedAt = status === "running" ? null : updatedAt;
    const nativeId = `${turn.scope}${id}`;
    const settled =
      status === "completed" && openCodeCommandFailed(tool.name, result?.metadata)
        ? "failed"
        : status;
    yield* emitNode(state, turn, nativeId, "tool_call", settled, startedAt, completedAt);
    const turnItem = openCodeToolTurnItem(
      {
        ...itemBase(state, turn, nativeId, settled, startedAt, completedAt, updatedAt),
        ...(result?.nativeTaskId === undefined
          ? {}
          : { nativeItemRef: ref(result.nativeTaskId) }),
      },
      {
        name: tool.name,
        input: tool.input,
        output: result?.output,
        files: result?.files,
        completedMetadata:
          status === "completed" || result?.nativeTaskId !== undefined
            ? result?.metadata
            : undefined,
      },
    );
    yield* emit({ type: "turn_item.updated", driver, turnItem });
  });
  return { emitTool };
};

export type OpenCode2SessionTools = ReturnType<typeof makeOpenCode2SessionTools>;
