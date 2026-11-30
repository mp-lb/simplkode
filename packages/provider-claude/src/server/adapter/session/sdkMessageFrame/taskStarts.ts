import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";
import type { SDKTaskStartedMessage } from "@anthropic-ai/claude-agent-sdk";
import { tailClaudeTaskOutput } from "../../ClaudeTaskOutputTail.ts";
import { field, text } from "../../unknownField.ts";
import { CLAUDE_WORKFLOW_TASK_TYPE } from "../../claudeWorkflowProgress.ts";
import { CLAUDE_PROVIDER } from "../../constants.ts";
import type { ActiveClaudeTurnContext, ClaudeLiveQueryContext } from "../../sessionState.ts";
import {
  claudeForkedSkillToolUseId,
  claudeTaskTypeFromSdkMessage,
  isClaudeNonSubagentTask,
} from "../../backgroundTasks.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Task starts: tailing a foreground command's output, or opening a subagent's node and transcript. */
export const makeClaudeSdkFrameTaskStarts = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    applyBackgroundTaskRosterMessage,
    backgroundedSubagentTaskIds,
    emitProviderEvent,
    fileSystem,
    findToolCall,
    followForkedSkillTranscript,
    forkedSkillToolUseIdsByTaskId,
    forkedSkillTranscripts,
    idAllocator,
    isNestedSubagentTask,
    path,
    pendingSubagentLaunchesByToolUseId,
    recoverResumedClaudeSubagent,
    resolveSubagentByToolUseId,
    sessionScope,
    sessionSubagentTaskIdsByToolUseId,
    taskOutputTails,
    updateClaudeSubagentNode,
    wakeBuffers,
  } = ctx;
  const startNonSubagentTask = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    context: ActiveClaudeTurnContext,
    message: SDKTaskStartedMessage,
  ) {
    const tailedCall =
      message.tool_use_id === undefined
        ? undefined
        : findToolCall(context, message.tool_use_id);
    if (
      liveQuery.taskOutputRoot !== undefined &&
      message.task_type === "local_bash" &&
      // Older Claude Code builds omit the flag on foreground calls.
      message.is_backgrounded !== true &&
      tailedCall?.classification.itemType === "command_execution" &&
      !taskOutputTails.has(tailedCall.nativeItemId)
    ) {
      const itemId = idAllocator.derive.turnItemFromProviderItem({
        driver: CLAUDE_PROVIDER,
        nativeItemId: tailedCall.nativeItemId,
      });
      const stop = yield* Deferred.make<void>();
      const fiber = yield* tailClaudeTaskOutput({
        root: liveQuery.taskOutputRoot,
        sessionId: message.session_id,
        taskId: message.task_id,
        stop,
        onChunk: (chunk) =>
          emitProviderEvent({
            type: "command_output.delta",
            driver: CLAUDE_PROVIDER,
            threadId: tailedCall.threadId,
            itemId,
            chunk,
          }),
      }).pipe(
        Effect.provideService(FileSystem.FileSystem, fileSystem),
        Effect.provideService(Path.Path, path),
        Effect.forkIn(sessionScope),
      );
      taskOutputTails.set(tailedCall.nativeItemId, { fiber, stop });
    }
    context.ignoredTaskIds.add(message.task_id);
    yield* applyBackgroundTaskRosterMessage({
      nativeThreadId: liveQuery.nativeThreadId,
      message,
      activeContext: context,
    });
  });
  const startSubagentTask = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    context: ActiveClaudeTurnContext,
    message: SDKTaskStartedMessage,
  ) {
    const launch =
      message.tool_use_id === undefined
        ? undefined
        : pendingSubagentLaunchesByToolUseId.get(message.tool_use_id);
    if (message.tool_use_id !== undefined) {
      pendingSubagentLaunchesByToolUseId.delete(message.tool_use_id);
    }
    const owner =
      launch?.ownerToolUseId === undefined
        ? undefined
        : yield* resolveSubagentByToolUseId(context, launch.ownerToolUseId);
    // Nested subagents default to their owner's model.
    const model = launch?.model ?? owner?.task.model ?? undefined;
    if (
      message.is_backgrounded === true &&
      !(yield* isNestedSubagentTask(message.task_id))
    ) {
      yield* Ref.update(backgroundedSubagentTaskIds, (current) =>
        new Set(current).add(message.task_id),
      );
    }
    yield* recoverResumedClaudeSubagent({
      context,
      nativeThreadId: liveQuery.nativeThreadId,
      taskId: message.task_id,
      toolUseId: message.tool_use_id,
      title: message.description,
    });
    const isWorkflow =
      claudeTaskTypeFromSdkMessage(message) === CLAUDE_WORKFLOW_TASK_TYPE;
    const workflowName = isWorkflow ? text(field(message, "workflow_name")) : undefined;

    yield* updateClaudeSubagentNode({
      context,
      taskId: message.task_id,
      ...(message.task_type === undefined ? {} : { nativeTaskType: message.task_type }),
      ...(message.tool_use_id === undefined ? {} : { toolUseId: message.tool_use_id }),
      ...(message.prompt === undefined ? {} : { prompt: message.prompt }),
      ...(model === undefined ? {} : { model }),
      ...(launch?.effort === undefined ? {} : { effort: launch.effort }),
      ...(owner === undefined ? {} : { owner }),
      ...(isWorkflow
        ? {
            workflowFrame: message,
            ...(workflowName === undefined ? {} : { workflowName }),
          }
        : {}),

      title: message.description,
      status: "running",
      reopen: true,
      ...(message.run_id === undefined ? {} : { nativeRunId: message.run_id }),
    });
    const forkedSkillToolUseId = claudeForkedSkillToolUseId(message);
    if (forkedSkillToolUseId !== undefined) {
      forkedSkillToolUseIdsByTaskId.set(message.task_id, forkedSkillToolUseId);
      yield* Ref.update(sessionSubagentTaskIdsByToolUseId, (current) =>
        new Map(current).set(forkedSkillToolUseId, message.task_id),
      );
      const previous = forkedSkillTranscripts.get(forkedSkillToolUseId);
      if (previous !== undefined) yield* Fiber.interrupt(previous.fiber);
      const shownUuids = new Set<string>();
      const finish = yield* Deferred.make<void>();
      const fiber = yield* followForkedSkillTranscript(
        context,
        message.task_id,
        shownUuids,
        finish,
      ).pipe(Effect.forkIn(sessionScope));
      forkedSkillTranscripts.set(forkedSkillToolUseId, { fiber, shownUuids, finish });
    }
    yield* Ref.update(wakeBuffers, (current) => {
      const entry = current.get(liveQuery.nativeThreadId);
      if (entry === undefined) return current;
      const replayIndex = entry.messages.indexOf(message);
      const messages = entry.messages.filter(
        (buffered, index) =>
          !(
            (replayIndex === -1 || index < replayIndex) &&
            buffered.type === "system" &&
            (buffered.subtype === "task_started" ||
              buffered.subtype === "task_notification") &&
            buffered.task_id === message.task_id
          ),
      );
      return messages.length === entry.messages.length
        ? current
        : new Map(current).set(liveQuery.nativeThreadId, { ...entry, messages });
    });
  });
  const applyTaskStarted = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    context: ActiveClaudeTurnContext,
    message: SDKTaskStartedMessage,
  ) {
    if (isClaudeNonSubagentTask(message)) {
      yield* startNonSubagentTask(liveQuery, context, message);
    } else {
      yield* startSubagentTask(liveQuery, context, message);
    }
  });
  return { applyTaskStarted };
};
