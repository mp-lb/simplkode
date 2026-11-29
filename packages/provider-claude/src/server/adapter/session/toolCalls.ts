import type * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import {
  dynamicToolTitle,
  formatReadToolLabel,
  formatSearchToolLabel,
} from "@mp-lb/simplcode-shared/toolActivity";
import { isWorkspaceImagePreviewPath } from "@mp-lb/simplcode-shared/filePreview";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type {
  OrchestrationV2ExecutionNode,
  OrchestrationV2ProviderTurn,
  OrchestrationV2TurnItem,
  ThreadId,
} from "@mp-lb/simplcode-contracts";
import { CLAUDE_PROVIDER } from "../constants.ts";
import type { ActiveClaudeToolCall, ActiveClaudeTurnContext } from "../sessionState.ts";
import {
  claudeCommandOutputText,
  claudeFileChangeText,
  type ClaudeNativeToolOutput,
  claudeNativeToolOutputText,
  claudeNativeToolOutputValue,
  claudeToolNonExecutionKind,
  type ClaudeToolPresentation,
  type ClaudeToolResultContentBlock,
  fileNameFromClaudeTool,
  isClaudeToolResultError,
  NO_CLAUDE_NATIVE_TOOL_OUTPUT,
  WEB_FETCH_SNIPPET_MAX_CHARS,
  webSearchPatternsFromClaudeTool,
  webSearchResultsFromClaudeOutput,
  withoutTrailingHighSurrogate,
} from "../toolResults.ts";
import {
  classifyClaudeNativeTool,
  type ClaudeNativeToolInput,
  claudeNativeToolInputValue,
  type ClaudeToolClassification,
  commandInputFromClaudeTool,
  firstStringInputField,
} from "../tools.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionMonitors } from "./monitors.ts";
import type { ClaudeSessionEvents } from "./events.ts";

/** Tool calls: their turn items, start and settlement. */
export const makeClaudeSessionToolCalls = (
  ctx: ClaudeSessionInput & ClaudeSessionState & ClaudeSessionMonitors & ClaudeSessionEvents,
) => {
  const {
    emitProviderEvent,
    idAllocator,
    interruptedTurns,
    stopTaskOutputTail,
    subagentToolCalls,
  } = ctx;
  const buildToolCallArtifacts = (input: {
    readonly context: ActiveClaudeTurnContext | null;
    readonly nativeItemId: string;
    readonly toolName: string;
    readonly classification: ClaudeToolClassification;
    readonly toolInput: ClaudeNativeToolInput;
    readonly threadId: ThreadId;
    readonly runId: ProviderAdapter.ProviderAdapterV2TurnInput["runId"] | null;
    readonly rootNodeId: OrchestrationV2ExecutionNode["id"];
    readonly parentNodeId: OrchestrationV2ExecutionNode["id"];
    readonly ordinal: number;
    readonly output: ClaudeNativeToolOutput;
    readonly status: Extract<
      OrchestrationV2TurnItem["status"],
      "running" | "completed" | "failed" | "interrupted" | "cancelled"
    >;
    readonly startedAt: DateTime.Utc;
    readonly updatedAt: DateTime.Utc;
    readonly presentation: ClaudeToolPresentation | undefined;
    readonly toolNonExecutionKind?: string;
  }) => {
    const completedAt = input.status === "running" ? null : input.updatedAt;
    const nodeId = idAllocator.derive.nodeFromProviderItem({
      driver: CLAUDE_PROVIDER,
      nativeItemId: input.nativeItemId,
    });
    const turnItemId = idAllocator.derive.turnItemFromProviderItem({
      driver: CLAUDE_PROVIDER,
      nativeItemId: input.nativeItemId,
    });
    const nativeItemRef = {
      driver: CLAUDE_PROVIDER,
      nativeId: input.nativeItemId,
      strength: "strong" as const,
    };
    const node: OrchestrationV2ExecutionNode = {
      id: nodeId,
      threadId: input.threadId,
      runId: input.runId,
      parentNodeId: input.parentNodeId,
      rootNodeId: input.rootNodeId,
      kind: "tool_call",
      status: input.status,
      countsForRun: false,
      providerThreadId:
        input.runId === null ? null : (input.context?.input.providerThread.id ?? null),
      providerTurnId: input.runId === null ? null : (input.context?.providerTurnId ?? null),
      nativeItemRef,
      runtimeRequestId: null,
      checkpointScopeId: null,
      startedAt: input.startedAt,
      completedAt,
    };
    const readPath = ["read", "read file"].includes(input.classification.normalizedName)
      ? firstStringInputField(input.toolInput, ["file_path", "path"])?.trim()
      : undefined;
    const nativeToolInput = claudeNativeToolInputValue(input.toolInput);
    const searchTitle = ["grep", "glob", "ls"].includes(input.classification.normalizedName)
      ? formatSearchToolLabel({
          input:
            nativeToolInput !== null &&
            typeof nativeToolInput === "object" &&
            !Array.isArray(nativeToolInput)
              ? (nativeToolInput as Record<string, unknown>)
              : undefined,
        })
      : undefined;
    const itemBase = {
      ...(input.toolNonExecutionKind === undefined
        ? {}
        : { toolNonExecutionKind: input.toolNonExecutionKind }),
      id: turnItemId,
      threadId: input.threadId,
      runId: input.runId,
      nodeId,
      providerThreadId:
        input.runId === null ? null : (input.context?.input.providerThread.id ?? null),
      providerTurnId: input.runId === null ? null : (input.context?.providerTurnId ?? null),
      nativeItemRef,
      parentItemId: null,
      ordinal: input.ordinal,
      status: input.status,
      title:
        readPath !== undefined
          ? formatReadToolLabel(readPath)
          : (searchTitle ??
            dynamicToolTitle(input.toolName, nativeToolInput) ??
            input.presentation?.title ??
            null),
      startedAt: input.startedAt,
      completedAt,
      updatedAt: input.updatedAt,
    } satisfies Pick<
      OrchestrationV2TurnItem,
      | "id"
      | "threadId"
      | "runId"
      | "nodeId"
      | "providerThreadId"
      | "providerTurnId"
      | "nativeItemRef"
      | "parentItemId"
      | "ordinal"
      | "status"
      | "title"
      | "startedAt"
      | "completedAt"
      | "updatedAt"
    >;
    const viewedImagePath =
      readPath &&
      readPath.length <= 4096 &&
      !/[\r\n]/.test(readPath) &&
      isWorkspaceImagePreviewPath(readPath)
        ? readPath
        : undefined;
    const itemType = input.classification.itemType;
    const webSearchPatterns = webSearchPatternsFromClaudeTool({
      toolInput: input.toolInput,
      output: input.output,
    });
    const webSearchResults = webSearchResultsFromClaudeOutput(input.output);
    const webFetchUrl = firstStringInputField(input.toolInput, ["url"])?.trim();
    const outputValue = claudeNativeToolOutputValue(input.output);
    const outputText =
      itemType === "command_execution"
        ? claudeCommandOutputText(input.output)
        : itemType === "file_change"
          ? claudeFileChangeText(input.output)
          : claudeNativeToolOutputText(input.output);
    const turnItem: OrchestrationV2TurnItem =
      itemType === "command_execution"
        ? {
            ...itemBase,
            type: "command_execution",
            input: commandInputFromClaudeTool(input.toolName, input.toolInput),
            ...(outputText.length === 0 ? {} : { output: outputText }),
          }
        : itemType === "file_change"
          ? {
              ...itemBase,
              type: "file_change",
              fileName: fileNameFromClaudeTool(input.toolName, input.toolInput),
              ...(outputText.length === 0 ? {} : { diffStr: outputText }),
            }
          : itemType === "web_search"
            ? {
                ...itemBase,
                type: "web_search",
                ...(webSearchPatterns.length === 0
                  ? {}
                  : { patterns: [...webSearchPatterns] }),
                ...(webSearchResults.length > 0
                  ? { results: [...webSearchResults] }
                  : input.classification.normalizedName === "webfetch" &&
                      outputText.trim().length > 0
                    ? {
                        results: [
                          {
                            ...(webFetchUrl === undefined ? {} : { url: webFetchUrl }),
                            snippet: withoutTrailingHighSurrogate(
                              outputText.slice(0, WEB_FETCH_SNIPPET_MAX_CHARS),
                            ),
                          },
                        ],
                      }
                    : {}),
              }
            : {
                ...itemBase,
                type: "dynamic_tool",
                ...(input.presentation?.toolIcon === undefined
                  ? {}
                  : { toolIcon: input.presentation.toolIcon }),
                ...(input.presentation?.toolSource === undefined
                  ? {}
                  : { toolSource: input.presentation.toolSource }),
                toolName: input.toolName,
                ...(viewedImagePath === undefined ? {} : { viewedImagePath }),
                input: claudeNativeToolInputValue(input.toolInput),
                ...(outputValue === undefined ? {} : { output: outputValue }),
              };
    return { node, turnItem };
  };
  const emitToolCallArtifacts = Effect.fnUntraced(function* (artifacts: {
    readonly node: OrchestrationV2ExecutionNode;
    readonly turnItem: OrchestrationV2TurnItem;
  }) {
    yield* emitProviderEvent({
      type: "node.updated",
      driver: CLAUDE_PROVIDER,
      node: artifacts.node,
    });
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver: CLAUDE_PROVIDER,
      turnItem: artifacts.turnItem,
    });
  });
  const findToolCall = (context: ActiveClaudeTurnContext, nativeItemId: string) =>
    context.toolCalls.get(nativeItemId) ?? subagentToolCalls.get(nativeItemId);
  const toolCallsFor = (context: ActiveClaudeTurnContext, toolCall: ActiveClaudeToolCall) =>
    toolCall.runId === null ? subagentToolCalls : context.toolCalls;
  const startToolCall = Effect.fnUntraced(function* (input: {
    readonly context: ActiveClaudeTurnContext | null;
    readonly nativeItemId: string;
    readonly toolName: string;
    readonly toolInput: ClaudeNativeToolInput;
    readonly presentation: ClaudeToolPresentation | undefined;
    readonly threadId: ThreadId;
    readonly runId: ProviderAdapter.ProviderAdapterV2TurnInput["runId"] | null;
    readonly rootNodeId: OrchestrationV2ExecutionNode["id"];
    readonly ordinal: number;
    readonly startedAt: DateTime.Utc;
    readonly registry: Map<string, ActiveClaudeToolCall>;
  }) {
    const toolCall: ActiveClaudeToolCall = {
      nativeItemId: input.nativeItemId,
      toolName: input.toolName,
      classification: classifyClaudeNativeTool(input.toolName),
      input: input.toolInput,
      threadId: input.threadId,
      runId: input.runId,
      rootNodeId: input.rootNodeId,
      parentNodeId: input.rootNodeId,
      ordinal: input.ordinal,
      startedAt: input.startedAt,
      ...(input.presentation === undefined ? {} : { presentation: input.presentation }),
    };
    input.registry.set(input.nativeItemId, toolCall);
    yield* emitToolCallArtifacts(
      buildToolCallArtifacts({
        context: input.context,
        nativeItemId: toolCall.nativeItemId,
        toolName: toolCall.toolName,
        classification: toolCall.classification,
        toolInput: toolCall.input,
        threadId: toolCall.threadId,
        runId: toolCall.runId,
        rootNodeId: toolCall.rootNodeId,
        parentNodeId: toolCall.parentNodeId,
        ordinal: toolCall.ordinal,
        output: NO_CLAUDE_NATIVE_TOOL_OUTPUT,
        status: "running",
        startedAt: toolCall.startedAt,
        updatedAt: toolCall.startedAt,
        presentation: input.presentation,
      }),
    );
    return toolCall;
  });
  const settleToolCall = Effect.fnUntraced(function* (input: {
    readonly context: ActiveClaudeTurnContext | null;
    readonly toolCall: ActiveClaudeToolCall;
    readonly registry: Map<string, ActiveClaudeToolCall>;
    readonly message: SDKMessage;
    readonly toolResult: ClaudeToolResultContentBlock;
    readonly output: ClaudeNativeToolOutput;
    readonly completedAt: DateTime.Utc;
    readonly stopped?: boolean;
  }) {
    const { toolCall } = input;
    const toolNonExecutionKind = claudeToolNonExecutionKind(
      input.message,
      input.toolResult.tool_use_id,
    );
    // Stop denial metadata distinguishes cancelled work from a real error
    // that happens to arrive after the turn was interrupted.
    const stopped =
      input.stopped === true ||
      (toolNonExecutionKind === "user-rejected" &&
        input.context !== null &&
        (yield* Ref.get(interruptedTurns)).has(input.context.providerTurnId));
    yield* stopTaskOutputTail(toolCall.nativeItemId);
    yield* emitToolCallArtifacts(
      buildToolCallArtifacts({
        context: input.context,
        nativeItemId: toolCall.nativeItemId,
        toolName: toolCall.toolName,
        classification: toolCall.classification,
        toolInput: toolCall.input,
        threadId: toolCall.threadId,
        runId: toolCall.runId,
        rootNodeId: toolCall.rootNodeId,
        parentNodeId: toolCall.parentNodeId,
        ordinal: toolCall.ordinal,
        output: input.output,
        status:
          toolNonExecutionKind === "cancelled" || toolNonExecutionKind === "interrupted"
            ? toolNonExecutionKind
            : isClaudeToolResultError(input.toolResult)
              ? stopped
                ? "interrupted"
                : "failed"
              : "completed",
        ...(toolNonExecutionKind === undefined ? {} : { toolNonExecutionKind }),
        startedAt: toolCall.startedAt,
        updatedAt: input.completedAt,
        presentation: toolCall.presentation,
      }),
    );
    input.registry.delete(toolCall.nativeItemId);
  });
  const endToolCalls = Effect.fnUntraced(function* (input: {
    readonly context: ActiveClaudeTurnContext | null;
    readonly toolCalls: ReadonlyArray<ActiveClaudeToolCall>;
    readonly status: Extract<
      OrchestrationV2ProviderTurn["status"],
      "interrupted" | "failed" | "cancelled"
    >;
    readonly completedAt: DateTime.Utc;
  }) {
    for (const toolCall of input.toolCalls) {
      yield* stopTaskOutputTail(toolCall.nativeItemId);
      yield* emitToolCallArtifacts(
        buildToolCallArtifacts({
          context: input.context,
          nativeItemId: toolCall.nativeItemId,
          toolName: toolCall.toolName,
          classification: toolCall.classification,
          toolInput: toolCall.input,
          threadId: toolCall.threadId,
          runId: toolCall.runId,
          rootNodeId: toolCall.rootNodeId,
          parentNodeId: toolCall.parentNodeId,
          ordinal: toolCall.ordinal,
          output: NO_CLAUDE_NATIVE_TOOL_OUTPUT,
          status: input.status,
          startedAt: toolCall.startedAt,
          updatedAt: input.completedAt,
          presentation: toolCall.presentation,
        }),
      );
    }
  });
  return {
    buildToolCallArtifacts,
    emitToolCallArtifacts,
    findToolCall,
    toolCallsFor,
    startToolCall,
    settleToolCall,
    endToolCalls,
  };
};

export type ClaudeSessionToolCalls = ReturnType<typeof makeClaudeSessionToolCalls>;
