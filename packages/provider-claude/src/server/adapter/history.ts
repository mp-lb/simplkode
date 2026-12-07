import * as HostProcess from "@mp-lb/simplkode-shared/HostProcess";
import * as Predicate from "effect/Predicate";
import * as Effect from "effect/Effect";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as ChildProcess from "effect/process/ChildProcess";
import { field } from "./unknownField.ts";
import { spawnAndCollect } from "@mp-lb/simplkode-provider-core/server/snapshotProbe";
import { isClaudeTranscriptConversationLine } from "./subagents.ts";
import { encodeClaudeJson } from "./constants.ts";
import { ClaudeAgentSdkQueryRunnerError } from "./errors.ts";

export const decodeClaudeHistoryMessages = Schema.decodeUnknownEffect(
  Schema.fromJsonString(
    Schema.Array(
      Schema.Struct({
        type: Schema.String,
        uuid: Schema.String,
        message: Schema.Struct({ content: Schema.Unknown, model: Schema.optional(Schema.Unknown) }),
      }),
    ),
  ),
);

interface ClaudeHistoryMessage {
  readonly type: string;
  readonly uuid: string;
  readonly message: { readonly content: unknown; readonly model?: unknown };
}

// The placeholder reply the CLI records for a failed request.
export function claudeHistoryEndsOnFailedRequest(
  messages: ReadonlyArray<ClaudeHistoryMessage>,
): boolean {
  const last = messages.at(-1);
  return last?.type === "assistant" && last.message.model === "<synthetic>";
}

// Claude's interactive reply-on-resume removes native abort rows before querying the saved history.
function claudeMessagesBeforeTrailingAborts(messages: ReadonlyArray<ClaudeHistoryMessage>): number {
  let end = messages.length;
  let toolInterrupted = false;
  while (end > 0) {
    const message = messages[end - 1]!;
    const content = message.message.content;
    const blocks = typeof content === "string" ? [{ type: "text", text: content }] : content;
    if (message.type !== "user" || !Array.isArray(blocks) || blocks.length === 0) break;
    const stop = blocks.every(
      (block: unknown) =>
        Predicate.isObject(block) &&
        block.type === "text" &&
        (block.text === "[Request interrupted by user]" ||
          block.text === "[Request interrupted by user for tool use]"),
    );
    if (stop) {
      toolInterrupted ||= blocks.some(
        (block: unknown) =>
          Predicate.isObject(block) && block.text === "[Request interrupted by user for tool use]",
      );
      end--;
      continue;
    }
    if (
      toolInterrupted &&
      blocks.every(
        (block: unknown) =>
          Predicate.isObject(block) &&
          block.type === "tool_result" &&
          block.is_error === true &&
          typeof block.content === "string" &&
          block.content.startsWith("The user doesn't want to proceed with this tool use."),
      )
    ) {
      end--;
      continue;
    }
    break;
  }
  return end;
}

export function claudeResumeSessionAt(
  messages: ReadonlyArray<ClaudeHistoryMessage>,
): string | undefined {
  const end = claudeMessagesBeforeTrailingAborts(messages);
  return end === messages.length ? undefined : messages[end - 1]?.uuid;
}

// Transcript lines can exceed 100 KB; the tail only has to reach this process's last message.
export const CLAUDE_TRANSCRIPT_TAIL_BYTES = 2 * 1024 * 1024;

// A long terminal exchange pushes that message out of the tail; one wider read looks for it.
export const CLAUDE_TRANSCRIPT_WIDE_TAIL_BYTES = 32 * 1024 * 1024;

/** Whether a live process missed messages a terminal `claude --resume` appended to its session.
 * Anchors on the last message the process emitted; Claude flushes the file after streaming, so
 * an emitted message can be missing from it. Lines with no anchor before them prove nothing:
 * they can all predate the process, so the answer is undefined. */
export function claudeTranscriptHasUnseenMessages(
  lines: ReadonlyArray<string>,
  emittedUuids: ReadonlySet<string>,
): boolean | undefined {
  let anchored = false;
  let unseen: Array<ClaudeHistoryMessage> = [];
  for (const line of lines) {
    let entry: unknown;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const uuid = field(entry, "uuid");
    if (typeof uuid !== "string" || !isClaudeTranscriptConversationLine(entry)) continue;
    if (emittedUuids.has(uuid)) {
      anchored = true;
      unseen = [];
      continue;
    }
    if (
      field(entry, "isSidechain") === true ||
      field(entry, "isMeta") === true ||
      field(entry, "isCompactSummary") === true
    ) {
      continue;
    }
    unseen.push({ type: entry.type, uuid, message: { content: entry.message.content } });
  }
  return anchored ? claudeMessagesBeforeTrailingAborts(unseen) > 0 : undefined;
}

// The SDK reads CLAUDE_CONFIG_DIR from process.env. Isolate custom homes in a
// worker so concurrent providers keep the server's environment.
export const runClaudeWorker = Effect.fn("runClaudeWorker")(function* (input: {
  readonly method: "getSessionMessages";
  readonly sessionId: string;
  readonly options?: { readonly dir?: string };
  readonly environment: NodeJS.ProcessEnv;
}) {
  const path = yield* Path.Path;
  const fromSource = import.meta.url.endsWith(".ts");
  // A single executable hosts the worker itself; it has no sibling script.
  const workerArguments = (yield* HostProcess.IsExecutable)
    ? ["__claude-history"]
    : [
        ...(fromSource ? ["--experimental-strip-types"] : []),
        yield* path.fromFileUrl(
          new URL(
            fromSource ? "../../claude-history-worker.ts" : "./claude-history-worker.mjs",
            import.meta.url,
          ),
        ),
      ];
  const executablePath = yield* HostProcess.ExecutablePath;
  const result = yield* spawnAndCollect(
    executablePath,
    ChildProcess.make(
      executablePath,
      [...workerArguments, input.method, input.sessionId, encodeClaudeJson(input.options ?? {})],
      {
        env: {
          ...input.environment,
          ELECTRON_RUN_AS_NODE: "1",
        },
      },
    ),
    // Complete session histories have no status-probe size limit; stderr stays bounded.
    { maxStdoutBytes: Number.POSITIVE_INFINITY },
  ).pipe(Effect.timeout("30 seconds"));
  if (result.code !== 0) {
    return yield* new ClaudeAgentSdkQueryRunnerError({
      method: input.method,
      cause: result.stderr.trim() || `Claude history worker exited with code ${result.code}.`,
    });
  }
  return result.stdout;
});
