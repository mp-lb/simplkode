import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";
import type {
  ActiveClaudeToolCall,
  ActiveClaudeTurnContext,
  ClaudeLiveQueryContext,
} from "../../sessionState.ts";
import {
  applyClaudeTaskTool,
  claudeTaskField,
  claudeTaskSteps,
  readClaudeTaskList,
} from "../../tasks.ts";
import { type ClaudeNativeToolOutput, claudeNativeToolOutputValue } from "../../toolResults.ts";
import { claudeNativeToolInputValue } from "../../tools.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** The session's task list, updated from a task tool's result and shown as the turn's plan. */
export const makeClaudeSdkFrameTaskLists = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const { adapterOptions, emitClaudePlanProjection, fileSystem, path, taskListsByNativeThread } =
    ctx;
  const updateTaskListFromToolCall = Effect.fnUntraced(function* (input: {
    readonly liveQuery: ClaudeLiveQueryContext;
    readonly context: ActiveClaudeTurnContext;
    readonly toolCall: ActiveClaudeToolCall;
    readonly output: ClaudeNativeToolOutput;
  }) {
    const { liveQuery, context, toolCall, output } = input;
    const taskLists = yield* Ref.get(taskListsByNativeThread);
    const knownTaskList = taskLists.get(liveQuery.nativeThreadId);
    const outputValue = claudeNativeToolOutputValue(output);
    // A structured TaskList already supplies a snapshot. Anything else, including
    // a subagent's text-only TaskList, needs Claude's persisted list once;
    // afterward the cache also records an unavailable store.
    const storedTaskList =
      !taskLists.has(liveQuery.nativeThreadId) &&
      !(
        toolCall.toolName === "TaskList" &&
        Array.isArray(claudeTaskField(outputValue, "tasks"))
      )
        ? yield* readClaudeTaskList({
            environment: adapterOptions.environment,
            cwd: context.input.runtimePolicy.cwd,
            nativeThreadId: liveQuery.nativeThreadId,
          }).pipe(
            Effect.provideService(FileSystem.FileSystem, fileSystem),
            Effect.provideService(Path.Path, path),
          )
        : undefined;
    const taskList =
      applyClaudeTaskTool(
        knownTaskList ?? storedTaskList ?? new Map(),
        toolCall.toolName,
        claudeNativeToolInputValue(toolCall.input),
        outputValue,
      ) ?? storedTaskList;
    yield* Ref.set(
      taskListsByNativeThread,
      new Map(taskLists).set(liveQuery.nativeThreadId, taskList ?? knownTaskList),
    );
    if (taskList !== undefined) {
      yield* emitClaudePlanProjection({
        context,
        nativeItemId: `claude-tasks:${context.providerTurnId}`,
        kind: "todo_list",
        steps: claudeTaskSteps(taskList),
      }).pipe(Effect.orDie);
    }
  });
  return { updateTaskListFromToolCall };
};
