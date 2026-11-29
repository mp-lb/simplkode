import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import { field, text } from "../unknownField.ts";
import {
  initialWorkflowAgentTranscriptCursor,
  readWorkflowAgentTranscript,
} from "../workflowAgentTranscript.ts";
import {
  CLAUDE_WORKFLOW_TASK_TYPE,
  mergeClaudeWorkflowProgress,
} from "../claudeWorkflowProgress.ts";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type {
  OrchestrationV2ExecutionNode,
  OrchestrationV2Subagent,
  OrchestrationV2WorkflowRunHandles,
  RunId,
} from "@mp-lb/simplcode-contracts";
import {
  makeSubagentChildThread,
  subagentThreadTitle,
} from "@mp-lb/simplcode-provider-core/server/subagentProjection";
import {
  CLAUDE_FORKED_SKILL_TRANSCRIPT_POLL,
  CLAUDE_PROVIDER,
  WORKFLOW_MEMBER_TRANSCRIPT_FLUSH_MS,
} from "../constants.ts";
import type {
  ActiveClaudeSubagent,
  ActiveClaudeTurnContext,
  ClaudeLiveQueryContext,
} from "../sessionState.ts";
import {
  claudeSubagentModelSelection,
  isClaudeTranscriptConversationLine,
  isClaudeTranscriptTurnEnd,
} from "../subagents.ts";
import {
  claudeToolResultBlocksFromAssistantMessage,
  claudeToolResultBlocksFromUserMessage,
  parentToolUseIdFromSdkMessage,
} from "../toolResults.ts";
import { isClaudeNonSubagentTask } from "../backgroundTasks.ts";
import { normalizeClaudeResultText, textFromClaudeContent } from "../messages.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionMonitors } from "./monitors.ts";
import type { ClaudeSessionEvents } from "./events.ts";
import type { ClaudeSessionToolCalls } from "./toolCalls.ts";
import type { ClaudeSessionSubagentTranscripts } from "./subagentTranscripts.ts";
import type { ClaudeSessionWorkflow } from "./workflow.ts";

/** Claude's own subagents: their child threads, transcripts, tool calls and outcomes. */
export const makeClaudeSessionSubagents = (
  ctx: ClaudeSessionInput
    & ClaudeSessionState
    & ClaudeSessionMonitors
    & ClaudeSessionEvents
    & ClaudeSessionToolCalls
    & ClaudeSessionSubagentTranscripts
    & ClaudeSessionWorkflow,
) => {
  const {
    appliedSubagentOutcomes,
    claudeTaskOutcome,
    emitProviderEvent,
    emitSubagentConversationMessage,
    endToolCalls,
    findSubagentTranscriptDir,
    findToolCall,
    idAllocator,
    input,
    interruptedTurns,
    modelCatalogCell,
    pendingSubagentFramesByToolUseId,
    projectClaudeWorkflowMembers,
    projectSubagentTranscriptLine,
    queryRunner,
    readSubagentTranscriptEffort,
    resolveItemOrdinal,
    sessionSubagentTaskIdsByToolUseId,
    sessionSubagentsByTaskId,
    settledTurnByNativeThread,
    subagentProjectionTarget,
    subagentStopOutcomes,
    subagentToolCalls,
    wakeBuffers,
    withWorkflowMemberThreadIds,
  } = ctx;
  const claudeSubagentIds = (context: ActiveClaudeTurnContext, taskId: string) => ({
    nodeId: idAllocator.derive.nodeFromProviderItem({
      driver: CLAUDE_PROVIDER,
      nativeItemId: `task:${taskId}`,
    }),
    childRootNodeId: idAllocator.derive.nodeFromProviderItem({
      driver: CLAUDE_PROVIDER,
      nativeItemId: `task:${taskId}:thread-root`,
    }),
    childThreadId: idAllocator.derive.subagentThread({
      driver: CLAUDE_PROVIDER,
      nativeThreadId: `${context.input.providerThread.id}:${taskId}`,
    }),
    turnItemId: idAllocator.derive.turnItemFromProviderItem({
      driver: CLAUDE_PROVIDER,
      nativeItemId: `task:${taskId}:subagent`,
    }),
  });
  // Resume frames reference the launch call, but task_started names SendMessage; recover the mapping from CLI storage.
  const recoverResumedClaudeSubagent = Effect.fnUntraced(function* (resume: {
    readonly context: ActiveClaudeTurnContext;
    readonly nativeThreadId: string;
    readonly taskId: string;
    readonly toolUseId: string | undefined;
    readonly title: string;
  }) {
    if (
      resume.toolUseId === undefined ||
      findToolCall(resume.context, resume.toolUseId) === undefined ||
      resume.context.subagentsByTaskId.has(resume.taskId) ||
      (yield* Ref.get(sessionSubagentsByTaskId)).has(resume.taskId)
    ) {
      return;
    }
    const launchToolUseId = yield* queryRunner
      .subagentLaunchToolUseId({
        sessionId: resume.nativeThreadId,
        agentId: resume.taskId,
        dir: resume.context.input.runtimePolicy.cwd,
        threadId: resume.context.input.threadId,
        providerSessionId: input.providerSessionId,
      })
      .pipe(
        Effect.catch(() =>
          Effect.logWarning("orchestration-v2.claude-subagent-launch-lookup-failed", {
            taskId: resume.taskId,
          }).pipe(Effect.as(null)),
        ),
      );
    if (launchToolUseId === null || launchToolUseId === resume.toolUseId) {
      return;
    }
    const ids = claudeSubagentIds(resume.context, resume.taskId);
    const now = yield* DateTime.now;
    const subagent: ActiveClaudeSubagent = {
      nativeTaskType: undefined,
      confirmedOutcome: undefined,
      childThread: null,
      task: {
        id: ids.nodeId,
        threadId: resume.context.input.threadId,
        runId: resume.context.input.runId,
        parentNodeId: resume.context.input.rootNodeId,
        origin: "provider_native",
        createdBy: "agent",
        driver: CLAUDE_PROVIDER,
        providerInstanceId: resume.context.input.modelSelection.instanceId,
        providerThreadId: null,
        childThreadId: ids.childThreadId,
        nativeTaskRef: {
          driver: CLAUDE_PROVIDER,
          nativeId: resume.taskId,
          strength: "strong",
        },
        prompt: "",
        title: resume.title,
        model: null,
        result: null,
        status: "completed",
        startedAt: now,
        completedAt: now,
        updatedAt: now,
      },
      rootNodeId: resume.context.input.rootNodeId,
      childThreadId: ids.childThreadId,
      childRootNodeId: ids.childRootNodeId,
      turnItemId: ids.turnItemId,
      turnItemOrdinal: yield* resolveItemOrdinal(
        resume.context,
        `task:${resume.taskId}:subagent`,
      ),
      providerTurnId: resume.context.providerTurnId,
      runToolUseId: launchToolUseId,
      effort: undefined,
      nextChildItemOrdinal: 100,
      resultNativeItemId: `task:${resume.taskId}:result`,
      resultItemOrdinal: null,
      lastAssistantText: null,
      lastAssistantMessageId: null,
    };
    yield* Ref.update(sessionSubagentsByTaskId, (current) =>
      new Map(current).set(resume.taskId, subagent),
    );
    yield* Ref.update(sessionSubagentTaskIdsByToolUseId, (current) =>
      new Map(current).set(launchToolUseId, resume.taskId),
    );
  });
  const confirmedSubagentOutcome = (task: OrchestrationV2Subagent | undefined) => {
    if (
      task === undefined ||
      task.completedAt === null ||
      (task.status !== "completed" && task.status !== "failed" && task.status !== "cancelled")
    )
      return;
    return { status: task.status, completedAt: task.completedAt, result: task.result };
  };
  const discardBufferedSubagentStarts = (
    nativeThreadId: string,
    taskId: string,
    outcome: SDKMessage,
  ) =>
    Ref.update(wakeBuffers, (current) => {
      const entry = current.get(nativeThreadId);
      if (entry === undefined) return current;
      const outcomeIndex = entry.messages.indexOf(outcome);
      const messages = entry.messages.filter(
        (buffered, index) =>
          !(
            (outcomeIndex === -1 || index < outcomeIndex) &&
            buffered.type === "system" &&
            (buffered.subtype === "task_started" || buffered.subtype === "task_progress") &&
            buffered.task_id === taskId
          ),
      );
      return messages.length === entry.messages.length
        ? current
        : new Map(current).set(nativeThreadId, { ...entry, messages });
    });
  const updateClaudeSubagentNode = Effect.fnUntraced(function* (input: {
    readonly context: ActiveClaudeTurnContext;
    readonly taskId: string;
    readonly toolUseId?: string;
    readonly prompt?: string;
    readonly title?: string;
    readonly model?: string;
    readonly effort?: string;
    readonly owner?: ActiveClaudeSubagent;
    readonly nativeTaskType?: string;
    readonly progress?: string;
    readonly workflowFrame?: unknown;
    readonly workflowName?: string;
    readonly workflowRunHandles?: OrchestrationV2WorkflowRunHandles;
    readonly result?: string;
    readonly status: Extract<
      OrchestrationV2ExecutionNode["status"],
      "running" | "completed" | "failed" | "cancelled"
    >;
    readonly reopen?: boolean;
    readonly nativeRunId?: string;
    readonly nativeOutcome?: Extract<
      SDKMessage,
      { readonly type: "system"; readonly subtype: "task_notification" }
    >;
    // The process that ran it exited, which confirms the outcome as a native one would.
    readonly processExited?: true;
    readonly onlyIfRunningInRun?: RunId | null;
  }) {
    const registeredSubagent = (yield* Ref.get(sessionSubagentsByTaskId)).get(input.taskId);
    const existingSubagent =
      input.onlyIfRunningInRun !== undefined
        ? registeredSubagent
        : (input.context.subagentsByTaskId.get(input.taskId) ??
          (input.toolUseId === undefined
            ? undefined
            : input.context.subagentsByToolUseId.get(input.toolUseId)) ??
          registeredSubagent);
    if (existingSubagent === undefined && input.status !== "running") {
      return;
    }
    if (
      input.onlyIfRunningInRun !== undefined &&
      (existingSubagent?.task.status !== "running" ||
        existingSubagent.task.runId !== input.onlyIfRunningInRun)
    )
      return;
    // Only task_started may reopen a terminal task id on resume; late task_progress must not.
    const isReopen =
      input.reopen === true &&
      existingSubagent !== undefined &&
      existingSubagent.task.status !== "running" &&
      input.status === "running";
    if (
      existingSubagent !== undefined &&
      existingSubagent.task.status !== "running" &&
      input.status === "running" &&
      !isReopen
    ) {
      return;
    }
    // Resume task_started uses the SendMessage tool_use_id and sent message as its prompt.
    const resumeToolUseId =
      input.reopen === true &&
      existingSubagent !== undefined &&
      input.toolUseId !== undefined &&
      input.toolUseId !== existingSubagent.runToolUseId &&
      input.prompt !== undefined
        ? input.toolUseId
        : null;
    const lifecycleChanged =
      existingSubagent === undefined ||
      existingSubagent.task.status !== input.status ||
      (input.reopen === true && input.status === "running");

    const now = yield* DateTime.now;
    const nativeItemId = `task:${input.taskId}`;
    const derivedIds = claudeSubagentIds(input.context, input.taskId);
    const nodeId = existingSubagent?.task.id ?? derivedIds.nodeId;
    const childRootNodeId = existingSubagent?.childRootNodeId ?? derivedIds.childRootNodeId;
    const childThreadId = existingSubagent?.childThreadId ?? derivedIds.childThreadId;
    const turnItemOrdinal =
      existingSubagent?.turnItemOrdinal ??
      (yield* resolveItemOrdinal(input.context, `${nativeItemId}:subagent`));
    const priorTask =
      existingSubagent === undefined
        ? undefined
        : isReopen
          ? (({ progress: _staleProgress, ...rest }) => ({ ...rest, result: null }))(
              existingSubagent.task,
            )
          : existingSubagent.task;
    const workflow = mergeClaudeWorkflowProgress({
      previous: priorTask?.workflow,
      ...(input.workflowName === undefined ? {} : { name: input.workflowName }),
      ...(input.workflowRunHandles === undefined
        ? {}
        : { runHandles: input.workflowRunHandles }),
      message: input.workflowFrame,
    });
    const workflowWithThreads =
      workflow === undefined
        ? undefined
        : withWorkflowMemberThreadIds(workflow, childThreadId);
    // Unstated effort stays unknown until the transcript reports it: a custom agent definition may override the owner's.
    // Read it before the settle: a run stops consuming events once its subagents settle.
    const effort =
      existingSubagent === undefined
        ? input.effort
        : (existingSubagent.effort ??
          (lifecycleChanged &&
          input.status !== "running" &&
          existingSubagent.task.modelSelection !== undefined &&
          (input.nativeTaskType ?? existingSubagent.nativeTaskType) !==
            CLAUDE_WORKFLOW_TASK_TYPE
            ? yield* readSubagentTranscriptEffort(
                input.context,
                input.taskId,
                input.status === "completed",
              )
            : undefined));
    const model = input.model ?? priorTask?.model ?? null;
    const movesToCurrentRun =
      input.reopen === true && input.status === "running" && existingSubagent !== undefined;
    const task = {
      ...(priorTask ?? {
        id: nodeId,
        threadId: input.context.input.threadId,
        runId: input.context.input.runId,
        parentNodeId: input.owner?.task.id ?? input.context.input.rootNodeId,
        origin: "provider_native" as const,
        createdBy: "agent" as const,
        driver: CLAUDE_PROVIDER,
        providerInstanceId: input.context.input.modelSelection.instanceId,
        providerThreadId: null,
        childThreadId,
        nativeTaskRef: {
          driver: CLAUDE_PROVIDER,
          nativeId: input.taskId,
          strength: "strong" as const,
        },
        prompt: input.prompt ?? "",
        title: input.title ?? null,
        model: input.model ?? null,
        result: null,
        startedAt: now,
      }),
      status: input.status,
      ...(movesToCurrentRun ? { runId: input.context.input.runId } : {}),
      ...(input.prompt === undefined ? {} : { prompt: input.prompt }),
      ...(input.title === undefined ? {} : { title: input.title }),
      model,
      ...(existingSubagent === undefined || existingSubagent.task.modelSelection !== undefined
        ? {
            modelSelection: claudeSubagentModelSelection(
              modelCatalogCell.value,
              input.context.input.modelSelection.instanceId,
              model || input.context.input.modelSelection.model,
              effort,
            ),
          }
        : {}),
      ...(input.progress === undefined ? {} : { progress: input.progress }),
      ...(workflowWithThreads === undefined ? {} : { workflow: workflowWithThreads }),
      ...(input.result === undefined ? {} : { result: input.result }),
      ...(isReopen ? { startedAt: now } : {}),
      completedAt: input.status === "running" ? null : (priorTask?.completedAt ?? now),
      updatedAt: now,
    } satisfies OrchestrationV2Subagent;
    const subagent = {
      task,
      nativeTaskType: input.nativeTaskType ?? existingSubagent?.nativeTaskType,
      confirmedOutcome:
        input.nativeOutcome !== undefined || input.processExited === true
          ? confirmedSubagentOutcome(task)
          : isReopen
            ? undefined
            : existingSubagent?.confirmedOutcome,
      rootNodeId: existingSubagent?.rootNodeId ?? input.context.input.rootNodeId,
      childThreadId,
      childRootNodeId,
      turnItemId: existingSubagent?.turnItemId ?? derivedIds.turnItemId,
      turnItemOrdinal,
      providerTurnId:
        existingSubagent === undefined || movesToCurrentRun
          ? input.context.providerTurnId
          : existingSubagent.providerTurnId,
      runToolUseId:
        existingSubagent === undefined
          ? (input.toolUseId ?? null)
          : (resumeToolUseId ?? existingSubagent.runToolUseId),
      childThread: existingSubagent?.childThread ?? null,
      effort,
      nextChildItemOrdinal: existingSubagent?.nextChildItemOrdinal ?? 100,
      resultNativeItemId:
        existingSubagent === undefined
          ? `${nativeItemId}:result`
          : isReopen && input.nativeRunId !== undefined
            ? `${nativeItemId}:result:${input.nativeRunId}`
            : existingSubagent.resultNativeItemId,
      resultItemOrdinal: isReopen ? null : (existingSubagent?.resultItemOrdinal ?? null),
      lastAssistantText:
        input.reopen === true ? null : (existingSubagent?.lastAssistantText ?? null),
      lastAssistantMessageId:
        input.reopen === true ? null : (existingSubagent?.lastAssistantMessageId ?? null),
    } satisfies ActiveClaudeSubagent;
    // Ingestion can terminalize after lookup; reopen only that generation to preserve newer results.
    const accepted = yield* Ref.modify(sessionSubagentsByTaskId, (current) => {
      const registered = current.get(input.taskId);
      if (
        (input.onlyIfRunningInRun !== undefined &&
          (registered?.task.status !== "running" ||
            registered.task.runId !== input.onlyIfRunningInRun)) ||
        (registered !== undefined &&
          registered.task.status !== "running" &&
          input.status === "running" &&
          !(isReopen && registered === existingSubagent))
      ) {
        return [false, current] as const;
      }
      return [true, new Map(current).set(input.taskId, subagent)] as const;
    });
    if (!accepted) return;
    if (input.nativeOutcome !== undefined) appliedSubagentOutcomes.add(input.nativeOutcome);
    if (existingSubagent !== undefined && input.status !== "running") {
      const openCalls = [...subagentToolCalls.values()].filter(
        (toolCall) => toolCall.threadId === existingSubagent.childThreadId,
      );
      yield* endToolCalls({
        context: input.context,
        toolCalls: openCalls,
        status: input.status === "cancelled" ? "interrupted" : "failed",
        completedAt: yield* DateTime.now,
      });
      for (const toolCall of openCalls) {
        subagentToolCalls.delete(toolCall.nativeItemId);
      }
    }
    input.context.subagentsByTaskId.set(input.taskId, subagent);
    if (input.toolUseId !== undefined) {
      input.context.subagentsByToolUseId.set(input.toolUseId, subagent);
      const toolUseId = input.toolUseId;
      yield* Ref.update(sessionSubagentTaskIdsByToolUseId, (current) =>
        current.get(toolUseId) === input.taskId
          ? current
          : new Map(current).set(toolUseId, input.taskId),
      );
    }

    if (subagent.childThread === null) {
      const childThread = makeSubagentChildThread({
        parentThread: input.context.input.appThread,
        childThreadId,
        activeProviderThreadId: null,
        providerInstanceId: input.context.input.modelSelection.instanceId,
        modelSelection: task.modelSelection ?? input.context.input.modelSelection,
        title: subagentThreadTitle({
          parentTitle: input.context.input.appThread.title,
          prompt: task.prompt,
          title:
            workflowWithThreads === undefined
              ? task.title
              : `Workflow · ${workflowWithThreads.name ?? task.title ?? "Untitled"}`,
          ordinal: input.context.subagentsByTaskId.size,
        }),
        now,
        createdBy: "agent",
        creationSource: "provider",
      });
      // Recovery cannot tell whether the child thread was already persisted.
      yield* emitProviderEvent({
        type: "app_thread.created",
        driver: CLAUDE_PROVIDER,
        appThread: childThread,
        ...(existingSubagent === undefined ? {} : { createOnly: true }),
      });
      subagent.childThread = childThread;
    }

    if (lifecycleChanged) {
      yield* emitProviderEvent({
        type: "node.updated",
        driver: CLAUDE_PROVIDER,
        node: {
          id: nodeId,
          threadId: task.threadId,
          runId: task.runId,
          parentNodeId: task.parentNodeId,
          rootNodeId: subagent.rootNodeId,
          kind: "subagent",
          status: input.status,
          countsForRun: false,
          providerThreadId: input.context.input.providerThread.id,
          providerTurnId: input.context.providerTurnId,
          nativeItemRef: {
            driver: CLAUDE_PROVIDER,
            nativeId: input.taskId,
            strength: "strong",
          },
          runtimeRequestId: null,
          checkpointScopeId: null,
          startedAt: task.startedAt,
          completedAt: task.completedAt,
        },
      });
    }
    // Emit before child records so the resumed run can adopt the child thread.
    yield* emitProviderEvent({
      type: "subagent.updated",
      driver: CLAUDE_PROVIDER,
      subagent: task,
    });
    if (lifecycleChanged) {
      yield* emitProviderEvent({
        type: "node.updated",
        driver: CLAUDE_PROVIDER,
        node: {
          id: childRootNodeId,
          threadId: childThreadId,
          runId: null,
          parentNodeId: null,
          rootNodeId: childRootNodeId,
          kind: "root_turn",
          status: input.status,
          countsForRun: false,
          providerThreadId: null,
          providerTurnId: null,
          nativeItemRef: task.nativeTaskRef,
          runtimeRequestId: null,
          checkpointScopeId: null,
          startedAt: task.startedAt,
          completedAt: task.completedAt,
        },
      });
    }
    const promptNativeItemId =
      existingSubagent === undefined
        ? `${nativeItemId}:prompt`
        : resumeToolUseId === null
          ? null
          : `${nativeItemId}:prompt:${resumeToolUseId}`;
    if (promptNativeItemId !== null) {
      yield* emitSubagentConversationMessage({
        nativeItemId: promptNativeItemId,
        senderThreadId: input.context.input.threadId,
        threadId: childThreadId,
        rootNodeId: childRootNodeId,
        role: "user",
        text: task.prompt,
        // Workflow prompts are collapsed scripts; clients open with the plan. A brief must not be mistaken for a script.
        ...(existingSubagent === undefined
          ? { workflowScript: task.workflow !== undefined }
          : {}),
        ordinal: existingSubagent === undefined ? 100 : ++subagent.nextChildItemOrdinal,
        now,
      });
    }
    if (workflowWithThreads !== undefined) {
      yield* projectClaudeWorkflowMembers({
        coordinator: subagent,
        workflow: workflowWithThreads,
      });
      if ((yield* Ref.get(sessionSubagentsByTaskId)).get(input.taskId) !== subagent) return;
    }
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver: CLAUDE_PROVIDER,
      turnItem: {
        id: subagent.turnItemId,
        threadId: task.threadId,
        runId: task.runId,
        nodeId: task.id,
        providerThreadId: input.context.input.providerThread.id,
        providerTurnId: subagent.providerTurnId,
        nativeItemRef: task.nativeTaskRef,
        parentItemId: null,
        ordinal: subagent.turnItemOrdinal,
        status: task.status,
        title: task.title,
        startedAt: task.startedAt,
        completedAt: task.completedAt,
        updatedAt: task.updatedAt,
        type: "subagent",
        subagentId: task.id,
        origin: task.origin,
        driver: task.driver,
        providerInstanceId: task.providerInstanceId,
        childThreadId: task.childThreadId,
        prompt: task.prompt,
        ...(task.progress === undefined ? {} : { progress: task.progress }),
        result: task.result,
      },
    });

    if (input.nativeOutcome !== undefined && subagent.confirmedOutcome !== undefined) {
      const outcome = subagentStopOutcomes.get(input.taskId);
      if (outcome !== undefined) yield* Deferred.succeed(outcome, subagent.confirmedOutcome);
    }

    const resultAlreadyShown =
      input.status === "completed" &&
      input.result !== undefined &&
      normalizeClaudeResultText(subagent.lastAssistantText ?? "") ===
        normalizeClaudeResultText(input.result);
    if (
      input.result !== undefined &&
      input.result.trim().length > 0 &&
      input.status !== "running" &&
      !resultAlreadyShown
    ) {
      const resultItemOrdinal = subagent.resultItemOrdinal ?? ++subagent.nextChildItemOrdinal;
      subagent.resultItemOrdinal = resultItemOrdinal;
      yield* emitSubagentConversationMessage({
        nativeItemId: subagent.resultNativeItemId,
        threadId: childThreadId,
        rootNodeId: childRootNodeId,
        role: "assistant",
        text: input.result,
        ordinal: resultItemOrdinal,
        now,
      });
    }
  });
  const resolveSubagentByToolUseId = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    toolUseId: string,
  ) {
    const taskId = (yield* Ref.get(sessionSubagentTaskIdsByToolUseId)).get(toolUseId);
    const registered =
      taskId === undefined
        ? undefined
        : (yield* Ref.get(sessionSubagentsByTaskId)).get(taskId);
    return registered ?? context.subagentsByToolUseId.get(toolUseId);
  });
  const followForkedSkillTranscript = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    taskId: string,
    shownUuids: Set<string>,
    finish: Deferred.Deferred<void>,
  ) {
    let located: Effect.Success<ReturnType<typeof findSubagentTranscriptDir>>;
    let cursor = initialWorkflowAgentTranscriptCursor;
    let turnEnded = false;
    const drain = Effect.fnUntraced(function* () {
      if (located === undefined) return;
      const { transcriptDir, configDir } = located;
      for (let drained = false; !drained;) {
        const read = yield* readWorkflowAgentTranscript({
          transcriptDir,
          agentId: taskId,
          cursor,
          ...(configDir === undefined ? {} : { configDir }),
        }).pipe(Effect.option);
        if (Option.isNone(read)) break;
        const advanced = read.value.cursor.offset !== cursor.offset;
        cursor = read.value.cursor;
        // Stopping mid-line would leave a shown line unmarked and repeat it from the stream.
        yield* Effect.uninterruptible(
          Effect.gen(function* () {
            for (const line of read.value.lines) {
              const subagent = (yield* Ref.get(sessionSubagentsByTaskId)).get(taskId);
              const uuid = text(field(line, "uuid"));
              if (subagent === undefined || uuid === undefined || shownUuids.has(uuid)) {
                continue;
              }
              if (
                (yield* projectSubagentTranscriptLine(
                  subagentProjectionTarget(subagent),
                  line,
                )) &&
                isClaudeTranscriptConversationLine(line) &&
                line.type === "assistant"
              ) {
                const messageId =
                  typeof line.message.id === "string" ? line.message.id : null;
                const reply = textFromClaudeContent(line.message.content);
                subagent.lastAssistantText =
                  messageId !== null && messageId === subagent.lastAssistantMessageId
                    ? `${subagent.lastAssistantText ?? ""}\n${reply}`
                    : reply;
                subagent.lastAssistantMessageId = messageId;
              }
              shownUuids.add(uuid);
              turnEnded = isClaudeTranscriptTurnEnd(line);
            }
          }),
        );
        drained = !read.value.truncated || !advanced;
      }
    });
    while (true) {
      const finishing = yield* Deferred.await(finish).pipe(
        Effect.as(true),
        Effect.timeoutOrElse({
          duration: CLAUDE_FORKED_SKILL_TRANSCRIPT_POLL,
          orElse: () => Effect.succeed(false),
        }),
      );
      if ((yield* Ref.get(sessionSubagentsByTaskId)).get(taskId)?.task.status !== "running") {
        return;
      }
      located ??= yield* findSubagentTranscriptDir(context, taskId);
      yield* drain();
      if (!finishing) continue;
      // The fork's report is only in its transcript (the stream never sends it) and can land
      // just after the task_notification.
      if (located !== undefined && !turnEnded) {
        yield* Effect.sleep(WORKFLOW_MEMBER_TRANSCRIPT_FLUSH_MS);
        yield* drain();
      }
      return;
    }
  });
  const endSubagentCallsOfClosedQuery = Effect.fnUntraced(function* (
    nativeThreadId: string,
    status: "interrupted" | "failed",
  ) {
    const settled = settledTurnByNativeThread.get(nativeThreadId);
    if (settled === undefined || subagentToolCalls.size === 0) {
      return;
    }
    yield* endToolCalls({
      context: settled,
      toolCalls: [...subagentToolCalls.values()],
      status,
      completedAt: yield* DateTime.now,
    });
    subagentToolCalls.clear();
  });
  const endSubagentsOfClosedQuery = Effect.fnUntraced(function* (input: {
    readonly closedQuery: ClaudeLiveQueryContext;
    readonly context: ActiveClaudeTurnContext;
    readonly subagents: Iterable<readonly [string, ActiveClaudeSubagent]>;
    readonly buffered: ReadonlyArray<SDKMessage> | undefined;
    readonly interrupted: boolean;
  }) {
    for (const [taskId, subagent] of input.subagents) {
      if (
        subagent.task.status !== "running" ||
        input.closedQuery.subagentsFromEarlierProcesses.has(subagent)
      )
        continue;
      const latestLifecycle = input.buffered?.findLast(
        (
          message,
        ): message is Extract<
          SDKMessage,
          { readonly subtype: "task_started" | "task_notification" }
        > =>
          message.type === "system" &&
          (message.subtype === "task_started" || message.subtype === "task_notification") &&
          message.task_id === taskId,
      );
      const completion =
        latestLifecycle?.subtype === "task_notification" ? latestLifecycle : undefined;
      yield* updateClaudeSubagentNode({
        context: input.context,
        taskId,
        status: completion
          ? claudeTaskOutcome(completion.status)
          : input.interrupted
            ? "cancelled"
            : "failed",
        ...(completion === undefined
          ? {}
          : { workflowFrame: completion, result: completion.summary }),
        processExited: true,
        onlyIfRunningInRun: subagent.task.runId,
      });
    }
  });
  // A query opened while this one was closing inherited the subagents it ran, so
  // nothing else ends them. Leave the live query's own turn, roster and subagents alone.
  const endSubagentsOfReplacedQuery = Effect.fnUntraced(function* (
    closedQuery: ClaudeLiveQueryContext,
  ) {
    const context = closedQuery.lastTurn;
    if (context === null) return;
    yield* endSubagentsOfClosedQuery({
      closedQuery,
      context,
      subagents: [...(yield* Ref.get(sessionSubagentsByTaskId))].filter(([, subagent]) =>
        closedQuery.handedOffSubagents.has(subagent),
      ),
      buffered: (yield* Ref.get(wakeBuffers)).get(closedQuery.nativeThreadId)?.messages,
      interrupted:
        closedQuery.stopping ||
        (yield* Ref.get(interruptedTurns)).has(context.providerTurnId),
    });
  });
  const settledTurnForSubagentFrame = Effect.fnUntraced(function* (
    nativeThreadId: string,
    message: SDKMessage,
  ) {
    const settled = settledTurnByNativeThread.get(nativeThreadId);
    if (settled === undefined) {
      return null;
    }
    const userResults = claudeToolResultBlocksFromUserMessage(message);
    if (
      message.type === "user" &&
      userResults.length > 0 &&
      userResults.length === message.message.content.length &&
      userResults.every(
        (toolResult) => findToolCall(settled, toolResult.tool_use_id) !== undefined,
      )
    ) {
      return settled;
    }
    const bufferedStarts = (
      (yield* Ref.get(wakeBuffers)).get(nativeThreadId)?.messages ?? []
    ).flatMap((entry) =>
      entry.type === "system" &&
      entry.subtype === "task_started" &&
      !isClaudeNonSubagentTask(entry)
        ? [entry]
        : [],
    );
    const parentToolUseId = parentToolUseIdFromSdkMessage(message);
    const taskId =
      message.type === "system" && message.subtype === "task_progress"
        ? message.task_id
        : parentToolUseId === null
          ? undefined
          : (yield* Ref.get(sessionSubagentTaskIdsByToolUseId)).get(parentToolUseId);
    const returnedToolUseIds = new Set(
      [...claudeToolResultBlocksFromAssistantMessage(message), ...userResults].map(
        (toolResult) => toolResult.tool_use_id,
      ),
    );
    if (
      bufferedStarts.some(
        (start) =>
          start.task_id === taskId ||
          (start.tool_use_id !== undefined &&
            (start.tool_use_id === parentToolUseId ||
              returnedToolUseIds.has(start.tool_use_id))),
      )
    ) {
      return null;
    }
    if (taskId === undefined) {
      return parentToolUseId === null ? null : settled;
    }
    if (
      returnedToolUseIds.size > 0 &&
      bufferedStarts.some((start) => start.tool_use_id === undefined)
    ) {
      return null;
    }
    const subagent = (yield* Ref.get(sessionSubagentsByTaskId)).get(taskId);
    return subagent?.task.status === "running" ? settled : null;
  });
  const takeReleasableSubagentFrames = Effect.fnUntraced(function* (message: SDKMessage) {
    if (
      message.type !== "system" ||
      (message.subtype !== "task_started" &&
        message.subtype !== "task_progress" &&
        message.subtype !== "task_notification") ||
      message.tool_use_id === undefined ||
      !(yield* Ref.get(sessionSubagentsByTaskId)).has(message.task_id)
    ) {
      return [];
    }
    const toolUseId = message.tool_use_id;
    const taskId = message.task_id;
    yield* Ref.update(sessionSubagentTaskIdsByToolUseId, (current) =>
      current.get(toolUseId) === taskId ? current : new Map(current).set(toolUseId, taskId),
    );
    return yield* Ref.modify(pendingSubagentFramesByToolUseId, (current) => {
      const frames = current.get(toolUseId);
      if (frames === undefined) {
        return [[] as ReadonlyArray<SDKMessage>, current] as const;
      }
      const next = new Map(current);
      next.delete(toolUseId);
      return [frames, next] as const;
    });
  });
  return {
    claudeSubagentIds,
    recoverResumedClaudeSubagent,
    confirmedSubagentOutcome,
    discardBufferedSubagentStarts,
    updateClaudeSubagentNode,
    resolveSubagentByToolUseId,
    followForkedSkillTranscript,
    endSubagentCallsOfClosedQuery,
    endSubagentsOfClosedQuery,
    endSubagentsOfReplacedQuery,
    settledTurnForSubagentFrame,
    takeReleasableSubagentFrames,
  };
};

export type ClaudeSessionSubagents = ReturnType<typeof makeClaudeSessionSubagents>;
