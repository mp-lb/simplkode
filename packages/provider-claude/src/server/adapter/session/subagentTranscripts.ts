import * as HostProcess from "@mp-lb/simplcode-shared/HostProcess";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import { field, text } from "../unknownField.ts";
import { mergeWorkflowAgentMetadata, type WorkflowAgentMetadata } from "../workflowAgentAnswers.ts";
import {
  initialWorkflowAgentTranscriptCursor,
  readWorkflowAgentTranscript,
} from "../workflowAgentTranscript.ts";
import type { SDKAssistantMessage } from "@anthropic-ai/claude-agent-sdk";
import type { OrchestrationV2ExecutionNode, ThreadId } from "@mp-lb/simplcode-contracts";
import { mcpToolPresentation } from "@mp-lb/simplcode-provider-core/server/mcpToolPresentation";
import {
  makeSubagentConversationArtifacts,
} from "@mp-lb/simplcode-provider-core/server/subagentProjection";
import { CLAUDE_PROVIDER, WORKFLOW_MEMBER_TRANSCRIPT_FLUSH_MS } from "../constants.ts";
import type { ActiveClaudeSubagent, ActiveClaudeTurnContext } from "../sessionState.ts";
import {
  canonicalClaudeSubagentModel,
  type ClaudeSubagentProjectionTarget,
  isClaudeTranscriptConversationLine,
} from "../subagents.ts";
import {
  type ClaudeToolPresentation,
  claudeToolPresentationsFromAssistantMessage,
  claudeToolResultEntriesFromMessage,
  claudeToolUseBlocksFromAssistantMessage,
  toolNameFromClaudeToolResult,
} from "../toolResults.ts";
import {
  type ClaudeNativeToolInput,
  claudeNativeToolInputFromUnknown,
  EMPTY_CLAUDE_NATIVE_TOOL_INPUT,
} from "../tools.ts";
import { textFromClaudeContent } from "../messages.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionEvents } from "./events.ts";
import type { ClaudeSessionToolCalls } from "./toolCalls.ts";

/** Projecting subagent transcripts: their messages, thinking and tool calls. */
export const makeClaudeSessionSubagentTranscripts = (
  ctx: ClaudeSessionInput & ClaudeSessionState & ClaudeSessionEvents & ClaudeSessionToolCalls,
) => {
  const {
    adapterOptions,
    emitProviderEvent,
    fileSystem,
    idAllocator,
    input,
    modelCatalogCell,
    path,
    queryRunner,
    sessionSubagentsByTaskId,
    settleToolCall,
    startToolCall,
    subagentToolCalls,
  } = ctx;
  // A `context: fork` skill, or a foreground subagent whose replies were never streamed,
  // leaves no model on any frame; only its transcript records it, written once it finishes.
  const transcriptModel = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    nativeThreadId: string,
    taskId: string,
  ) {
    const registered = (yield* Ref.get(sessionSubagentsByTaskId)).get(taskId);
    if (
      registered === undefined ||
      registered.task.model !== null ||
      registered.task.status === "running"
    ) {
      return undefined;
    }
    const model = yield* queryRunner
      .subagentModel({
        sessionId: nativeThreadId,
        agentId: taskId,
        dir: context.input.runtimePolicy.cwd,
        threadId: context.input.threadId,
        providerSessionId: input.providerSessionId,
      })
      .pipe(
        Effect.catch(() =>
          Effect.logWarning("orchestration-v2.claude-subagent-model-lookup-failed", {
            taskId,
          }).pipe(Effect.as(null)),
        ),
      );
    return model === null || model === "<synthetic>"
      ? undefined
      : canonicalClaudeSubagentModel(modelCatalogCell.value, model);
  });
  const emitSubagentConversationMessage = Effect.fnUntraced(function* (input: {
    readonly nativeItemId: string;
    readonly threadId: ThreadId;
    readonly senderThreadId?: ThreadId;
    readonly rootNodeId: OrchestrationV2ExecutionNode["id"];
    readonly role: "user" | "assistant";
    readonly text: string;
    readonly workflowScript?: boolean;
    readonly ordinal: number;
    readonly now: DateTime.Utc;
  }) {
    const artifacts = makeSubagentConversationArtifacts({
      messageId: idAllocator.derive.messageFromProviderItem({
        driver: CLAUDE_PROVIDER,
        nativeItemId: input.nativeItemId,
      }),
      turnItemId: idAllocator.derive.turnItemFromProviderItem({
        driver: CLAUDE_PROVIDER,
        nativeItemId: input.nativeItemId,
      }),
      threadId: input.threadId,
      ...(input.senderThreadId === undefined ? {} : { senderThreadId: input.senderThreadId }),
      rootNodeId: input.rootNodeId,
      providerThreadId: null,
      providerTurnId: null,
      nativeItemRef: {
        driver: CLAUDE_PROVIDER,
        nativeId: input.nativeItemId,
        strength: "strong",
      },
      role: input.role,
      text: input.text,
      ...(input.workflowScript === undefined ? {} : { workflowScript: input.workflowScript }),
      ordinal: input.ordinal,
      now: input.now,
    });
    yield* emitProviderEvent({
      type: "message.updated",
      driver: CLAUDE_PROVIDER,
      message: artifacts.message,
    });
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver: CLAUDE_PROVIDER,
      turnItem: artifacts.turnItem,
    });
  });
  // Claude Code records the effort a subagent ran at only in its transcript.
  const findSubagentTranscriptDir = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    taskId: string,
  ) {
    const cwd = context.input.runtimePolicy.cwd;
    if (cwd === null) return undefined;
    const configured = adapterOptions.environment.CLAUDE_CONFIG_DIR?.trim();
    const configDir = configured ? path.resolve(cwd, configured) : undefined;
    const projectsDir = path.join(
      configDir ?? path.join(yield* HostProcess.HomeDirectory, ".claude"),
      "projects",
    );
    // Claude names the project folder after the resolved, possibly hashed, cwd; find the session instead.
    let found: string | undefined;
    for (const project of yield* fileSystem
      .readDirectory(projectsDir)
      .pipe(Effect.orElseSucceed((): ReadonlyArray<string> => []))) {
      const candidate = path.join(projectsDir, project, context.nativeThreadId, "subagents");
      if (
        yield* fileSystem
          .exists(path.join(candidate, `agent-${taskId}.jsonl`))
          .pipe(Effect.orElseSucceed(() => false))
      ) {
        found = candidate;
        break;
      }
    }
    return found === undefined ? undefined : { transcriptDir: found, configDir };
  });
  const readSubagentTranscriptEffort = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    taskId: string,
    completed: boolean,
  ) {
    const located = yield* findSubagentTranscriptDir(context, taskId);
    if (located === undefined) return undefined;
    const { transcriptDir, configDir } = located;
    let metadata: WorkflowAgentMetadata = {};
    let cursor = initialWorkflowAgentTranscriptCursor;
    const read = Effect.fnUntraced(function* () {
      while (metadata.messageId === undefined) {
        const next = yield* readWorkflowAgentTranscript({
          transcriptDir,
          agentId: taskId,
          cursor,
          ...(configDir === undefined ? {} : { configDir }),
        }).pipe(Effect.option);
        if (Option.isNone(next)) return false;
        metadata = mergeWorkflowAgentMetadata(next.value.lines, metadata);
        const advanced = next.value.cursor.offset !== cursor.offset;
        cursor = next.value.cursor;
        if (!next.value.truncated || !advanced) break;
      }
      return true;
    });
    // A completed subagent can settle before its first reply is flushed; wait out the flush once.
    if ((yield* read()) && completed && metadata.messageId === undefined) {
      yield* Effect.sleep(WORKFLOW_MEMBER_TRANSCRIPT_FLUSH_MS);
      yield* read();
    }
    return metadata.effort;
  });
  const subagentProjectionTarget = (
    subagent: ActiveClaudeSubagent,
  ): ClaudeSubagentProjectionTarget => ({
    childThreadId: subagent.childThreadId,
    childRootNodeId: subagent.childRootNodeId,
    nextOrdinal: () => ++subagent.nextChildItemOrdinal,
    toolCalls: subagentToolCalls,
  });
  const startSubagentToolCall = (
    target: ClaudeSubagentProjectionTarget,
    call: {
      readonly nativeItemId: string;
      readonly toolName: string;
      readonly toolInput: ClaudeNativeToolInput;
      readonly presentation: ClaudeToolPresentation | undefined;
      readonly startedAt: DateTime.Utc;
    },
  ) =>
    startToolCall({
      ...call,
      context: null,
      threadId: target.childThreadId,
      runId: null,
      rootNodeId: target.childRootNodeId,
      ordinal: target.nextOrdinal(),
      registry: target.toolCalls,
    });
  const emitSubagentThinking = Effect.fnUntraced(function* (
    target: ClaudeSubagentProjectionTarget,
    message: SDKAssistantMessage,
    at: DateTime.Utc,
  ) {
    const thinking = message.message.content.flatMap((block) =>
      block.type === "thinking" && block.thinking.trim().length > 0 ? [block.thinking] : [],
    );
    for (const [index, text] of thinking.entries()) {
      const nativeItemId = `${message.uuid}:thinking:${index}`;
      yield* emitProviderEvent({
        type: "turn_item.updated",
        driver: CLAUDE_PROVIDER,
        turnItem: {
          id: idAllocator.derive.turnItemFromProviderItem({
            driver: CLAUDE_PROVIDER,
            nativeItemId,
          }),
          threadId: target.childThreadId,
          runId: null,
          nodeId: target.childRootNodeId,
          providerThreadId: null,
          providerTurnId: null,
          nativeItemRef: {
            driver: CLAUDE_PROVIDER,
            nativeId: nativeItemId,
            strength: "strong",
          },
          parentItemId: null,
          ordinal: target.nextOrdinal(),
          type: "reasoning",
          title: "Thinking",
          text,
          streaming: false,
          status: "completed",
          startedAt: at,
          completedAt: at,
          updatedAt: at,
        },
      });
    }
  });
  const projectSubagentTranscriptLine = Effect.fnUntraced(function* (
    target: ClaudeSubagentProjectionTarget,
    line: unknown,
  ) {
    if (!isClaudeTranscriptConversationLine(line)) return false;
    const at =
      Option.getOrUndefined(DateTime.make(text(field(line, "timestamp")) ?? "")) ??
      (yield* DateTime.now);
    const presentations = claudeToolPresentationsFromAssistantMessage(line);
    for (const toolUse of claudeToolUseBlocksFromAssistantMessage(line)) {
      if (target.toolCalls.has(toolUse.id)) continue;
      yield* startSubagentToolCall(target, {
        nativeItemId: toolUse.id,
        toolName: toolUse.name,
        toolInput: claudeNativeToolInputFromUnknown(toolUse.input),
        presentation:
          presentations.get(toolUse.id) ??
          mcpToolPresentation({
            toolName: toolUse.name.replace(/^mcp__claude_ai_/u, "mcp__"),
          }),
        startedAt: at,
      });
    }
    for (const { toolResult, output } of claudeToolResultEntriesFromMessage(line)) {
      const toolCall =
        target.toolCalls.get(toolResult.tool_use_id) ??
        (yield* startSubagentToolCall(target, {
          nativeItemId: toolResult.tool_use_id,
          toolName: toolNameFromClaudeToolResult(toolResult),
          toolInput: EMPTY_CLAUDE_NATIVE_TOOL_INPUT,
          presentation: undefined,
          startedAt: at,
        }));
      yield* settleToolCall({
        context: null,
        toolCall,
        registry: target.toolCalls,
        message: line,
        toolResult,
        output,
        completedAt: at,
        // A denial written before Stop (a declined approval) is not the Stop's.
        stopped:
          target.stopRequestedAt !== undefined &&
          field(line, "toolDenialKind") !== undefined &&
          DateTime.toEpochMillis(at) >= target.stopRequestedAt,
      });
    }
    if (line.type !== "assistant") return false;
    yield* emitSubagentThinking(target, line, at);
    const assistantText = textFromClaudeContent(line.message.content);
    if (assistantText.length === 0) return false;
    yield* emitSubagentConversationMessage({
      nativeItemId: line.uuid,
      threadId: target.childThreadId,
      rootNodeId: target.childRootNodeId,
      role: "assistant",
      text: assistantText,
      ordinal: target.nextOrdinal(),
      now: at,
    });
    return true;
  });
  return {
    transcriptModel,
    emitSubagentConversationMessage,
    findSubagentTranscriptDir,
    readSubagentTranscriptEffort,
    subagentProjectionTarget,
    startSubagentToolCall,
    emitSubagentThinking,
    projectSubagentTranscriptLine,
  };
};

export type ClaudeSessionSubagentTranscripts = ReturnType<typeof makeClaudeSessionSubagentTranscripts>;
