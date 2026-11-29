import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import {
  type AcpToolCallState,
  extractToolCallCommand,
  makeToolCallState,
  normalizeToolKind,
} from "./toolCalls.ts";

interface AcpPermissionRequest {
  readonly kind: string | "unknown";
  readonly detail?: string;
  readonly toolCall?: AcpToolCallState;
}

export function parsePermissionRequest(
  params: EffectAcpSchema.RequestPermissionRequest,
): AcpPermissionRequest {
  const toolCall = makeToolCallState(
    {
      toolCallId: params.toolCall.toolCallId,
      title: params.toolCall.title,
      kind: params.toolCall.kind,
      status: params.toolCall.status,
      rawInput: params.toolCall.rawInput,
      rawOutput: params.toolCall.rawOutput,
      content: params.toolCall.content,
      locations: params.toolCall.locations,
    },
    { fallbackStatus: "pending" },
  );
  const kind = normalizeToolKind(params.toolCall.kind) ?? "unknown";
  // The person approves the command or title as the agent sent it, so the card gets its edges too:
  // a trailing carriage return is part of what would run.
  const sentTitle = params.toolCall.title ?? undefined;
  const detail =
    (toolCall?.command === undefined
      ? undefined
      : (extractToolCallCommand(params.toolCall.rawInput, sentTitle, toolCall.kind, true) ??
        toolCall.command)) ??
    (toolCall?.title !== undefined && toolCall.title === sentTitle?.trim()
      ? sentTitle
      : toolCall?.title) ??
    toolCall?.detail ??
    (typeof params.sessionId === "string" ? `Session ${params.sessionId}` : undefined);
  return {
    kind,
    ...(detail ? { detail } : {}),
    ...(toolCall ? { toolCall } : {}),
  };
}
