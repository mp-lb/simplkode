import * as HostProcess from "@mp-lb/simplcode-shared/HostProcess";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import { isClaudeConversationLine } from "../threads.ts";
import type { ClaudeLiveQueryContext } from "../sessionState.ts";
import { CLAUDE_GOAL_DEFERRING_TASK_TYPES } from "../backgroundTasks.ts";
import {
  CLAUDE_TRANSCRIPT_TAIL_BYTES,
  CLAUDE_TRANSCRIPT_WIDE_TAIL_BYTES,
  claudeTranscriptHasUnseenMessages,
} from "../history.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionBackgroundTasks } from "./backgroundTasks.ts";

/** Reading Claude's transcripts: missed messages and live background work. */
export const makeClaudeSessionTranscripts = (
  ctx: ClaudeSessionInput & ClaudeSessionState & ClaudeSessionBackgroundTasks,
) => {
  const {
    adapterOptions,
    fileSystem,
    path,
    pendingBackgroundTasksByNativeThread,
    rosterForNativeThread,
    session,
    sessionSubagentsByTaskId,
    wakeBuffers,
  } = ctx;
  const liveProcessRunsBackgroundWork = Effect.fnUntraced(function* (
    live: ClaudeLiveQueryContext,
    options?: { readonly forGoalCheck?: boolean },
  ) {
    if (
      rosterForNativeThread(
        yield* Ref.get(pendingBackgroundTasksByNativeThread),
        live.nativeThreadId,
      ).size > 0
    ) {
      return true;
    }
    const buffered = (yield* Ref.get(wakeBuffers)).get(live.nativeThreadId)?.messages ?? [];
    for (const [taskId, subagent] of yield* Ref.get(sessionSubagentsByTaskId)) {
      if (
        subagent.task.status === "running" &&
        !live.subagentsFromEarlierProcesses.has(subagent) &&
        (options?.forGoalCheck !== true ||
          subagent.nativeTaskType === undefined ||
          CLAUDE_GOAL_DEFERRING_TASK_TYPES.has(subagent.nativeTaskType)) &&
        !buffered.some(
          (message) =>
            message.type === "system" &&
            message.subtype === "task_notification" &&
            message.task_id === taskId,
        )
      ) {
        return true;
      }
    }
    return false;
  });
  const claudeProjectsDir = Effect.gen(function* () {
    const configuredDir = adapterOptions.environment.CLAUDE_CONFIG_DIR?.trim() ?? "";
    return path.join(
      configuredDir.length > 0
        ? path.resolve(session.cwd, configuredDir)
        : path.join(yield* HostProcess.HomeDirectory, ".claude"),
      "projects",
    );
  });
  const locateClaudeTranscript = Effect.fnUntraced(function* (nativeThreadId: string) {
    const projectsDir = yield* claudeProjectsDir;
    let newest: { readonly path: string; readonly mtime: number } | undefined;
    for (const project of yield* fileSystem.readDirectory(projectsDir)) {
      const candidate = path.join(projectsDir, project, `${nativeThreadId}.jsonl`);
      const info = yield* fileSystem.stat(candidate).pipe(Effect.option);
      if (Option.isNone(info) || info.value.type !== "File") continue;
      const mtime = Option.getOrUndefined(info.value.mtime)?.getTime() ?? 0;
      if (newest === undefined || mtime > newest.mtime) newest = { path: candidate, mtime };
    }
    return newest?.path;
  });
  // A failed read keeps the process: replacing it is only right when the file proves a miss.
  const liveProcessMissedTranscriptMessages = Effect.fn(
    "ClaudeAdapterV2.liveProcessMissedTranscriptMessages",
  )(
    function* (live: ClaudeLiveQueryContext) {
      if (live.emittedMessageUuids.size === 0) return false;
      live.transcriptPath ??= yield* locateClaudeTranscript(live.nativeThreadId);
      const transcriptPath = live.transcriptPath;
      if (transcriptPath === undefined) return false;
      const readTail = (maxBytes: number) =>
        Effect.scoped(
          Effect.gen(function* () {
            const handle = yield* fileSystem.open(transcriptPath, { flag: "r" });
            const size = Number((yield* handle.stat).size);
            const start = Math.max(0, size - maxBytes);
            yield* handle.seek(BigInt(start), "start");
            const bytes = yield* handle.readAlloc(size - start);
            const lines = (
              Option.isSome(bytes) ? new TextDecoder().decode(bytes.value) : ""
            ).split("\n");
            // The last piece is empty or a line Claude is still writing; a cut tail starts
            // mid-line.
            lines.pop();
            if (start > 0) lines.shift();
            return { lines, wholeFile: start === 0 };
          }),
        );
      for (const maxBytes of [
        CLAUDE_TRANSCRIPT_TAIL_BYTES,
        CLAUDE_TRANSCRIPT_WIDE_TAIL_BYTES,
      ]) {
        const tail = yield* readTail(maxBytes);
        const missed = claudeTranscriptHasUnseenMessages(
          tail.lines,
          live.emittedMessageUuids,
        );
        if (missed !== undefined) return missed;
        if (tail.wholeFile) break;
      }
      return false;
    },
    Effect.orElseSucceed(() => false),
  );
  // Metadata-only transcripts cannot be resumed or recreated; fail resumeThread to trigger a fresh session and handoff.
  const claudeTranscriptState = Effect.fn("ClaudeAdapterV2.claudeTranscriptState")(function* (
    nativeThreadId: string,
  ) {
    const projectsDir = yield* claudeProjectsDir;
    // Any message in any transcript copy means Claude may still resume it.
    let found = false;
    let unreadable = false;
    for (const project of yield* fileSystem.readDirectory(projectsDir)) {
      const transcriptPath = path.join(projectsDir, project, `${nativeThreadId}.jsonl`);
      // Stray files beside the project dirs fail with ENOTDIR.
      if (
        !(yield* fileSystem.exists(transcriptPath).pipe(Effect.orElseSucceed(() => false)))
      ) {
        continue;
      }
      const conversationLine = yield* fileSystem
        .stream(transcriptPath)
        .pipe(
          Stream.decodeText,
          Stream.splitLines,
          Stream.filter(isClaudeConversationLine),
          Stream.runHead,
          Effect.option,
        );
      if (Option.isNone(conversationLine)) {
        unreadable = true;
        continue;
      }
      if (Option.isSome(conversationLine.value)) {
        return "conversation" as const;
      }
      found = true;
    }
    return found && !unreadable ? ("empty" as const) : ("missing" as const);
  });
  return {
    liveProcessRunsBackgroundWork,
    claudeProjectsDir,
    locateClaudeTranscript,
    liveProcessMissedTranscriptMessages,
    claudeTranscriptState,
  };
};

export type ClaudeSessionTranscripts = ReturnType<typeof makeClaudeSessionTranscripts>;
