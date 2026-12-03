import {
  SessionId,
  type Attachment,
  type Entry,
} from "@mp-lb/simplcode-sessions";
import type { ChatAttachment, TurnItem } from "@mp-lb/simplcode-contracts";
import * as DateTime from "effect/DateTime";
import { describeValue } from "./describeValue.ts";
import { firstLine } from "./firstLine.ts";
import { secretRequestNotice } from "./secretRequestNotice.ts";
import { toAttachment } from "./toAttachment.ts";
import { toToolStatus } from "./toToolStatus.ts";

/**
 * One transcript entry for one of the engine's turn items, or null for items
 * a transcript doesn't show (requests, checkpoints, bookkeeping).
 */
export const toEntry = (
  item: TurnItem,
  attachmentUrl: (attachment: ChatAttachment) => string,
): Entry | null => {
  const base = {
    id: item.id,
    at: DateTime.formatIso(item.startedAt ?? item.updatedAt),
  };
  const tool = (
    kind: Extract<Entry, { type: "tool" }>["kind"],
    title: string,
    detail: string | null,
  ) =>
    ({
      ...base,
      type: "tool",
      kind,
      title,
      detail,
      status: toToolStatus(item.status),
    }) as const;

  switch (item.type) {
    case "user_message":
      return {
        ...base,
        type: "user",
        text: item.text,
        attachments: item.attachments.flatMap((attachment): Attachment[] => {
          const shown = toAttachment(attachment, attachmentUrl);
          return shown === null ? [] : [shown];
        }),
      };
    case "assistant_message":
      return {
        ...base,
        type: "assistant",
        text: item.text,
        streaming: item.streaming,
      };
    case "reasoning":
      return {
        ...base,
        type: "thinking",
        text: item.text,
        streaming: item.streaming,
      };
    case "command_execution":
      return tool("command", item.input, item.output ?? null);
    case "file_change":
      return tool("edit", item.fileName, item.diffStr ?? null);
    case "file_search":
      return tool("search", item.pattern ?? item.title ?? "Search files", null);
    case "web_search":
      return tool(
        "web",
        item.patterns?.join(", ") ?? item.title ?? "Search the web",
        null,
      );
    case "subagent":
      return {
        ...tool("agent", firstLine(item.prompt), item.result),
        ...(item.childThreadId === null
          ? {}
          : { childSessionId: SessionId.make(item.childThreadId) }),
      };
    case "dynamic_tool":
      return tool(
        "other",
        item.title ?? item.toolName ?? "Tool",
        describeValue(item.output),
      );
    case "todo_list":
      return tool(
        "other",
        "Update the plan",
        item.steps
          .map(
            (step) => `${step.status === "completed" ? "✓" : "·"} ${step.text}`,
          )
          .join("\n"),
      );
    case "error":
      // A provider retrying a failed request is still working: say so, and
      // show an error only once it gives up.
      return item.retry !== undefined && item.status === "running"
        ? {
            ...base,
            type: "notice",
            tone: "info",
            text: `${item.failure.message} Retrying (attempt ${item.retry.attempt}${
              item.retry.maxAttempts === null
                ? ""
                : ` of ${item.retry.maxAttempts}`
            })…`,
          }
        : item.retry !== undefined && item.status === "completed"
          ? {
              ...base,
              type: "notice",
              tone: "info",
              text: `Recovered after ${item.retry.attempt} ${
                item.retry.attempt === 1 ? "retry" : "retries"
              }.`,
            }
          : {
              ...base,
              type: "notice",
              tone: "error",
              text: item.failure.message,
            };
    case "system_notice":
      return {
        ...base,
        type: "notice",
        tone: item.level === "error" ? "error" : "info",
        text: item.message,
      };
    case "run_interrupt_result":
      return { ...base, type: "notice", tone: "info", text: item.message };
    case "secret_request":
      return {
        ...base,
        type: "notice",
        tone: "info",
        text: secretRequestNotice(item.label, item.secretStatus),
      };
    case "compaction":
      return {
        ...base,
        type: "notice",
        tone: "info",
        text: "Conversation compacted",
      };
    default:
      return null;
  }
};
