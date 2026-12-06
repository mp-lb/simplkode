import { SessionError, type SessionId } from "@mp-lb/simplcode-sessions";
import { ThreadId } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import { findChatFolder } from "../../chats/findChatFolder.ts";
import { ServerConfig } from "../../config.ts";
import { newIds } from "../newIds.ts";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { dispatch } from "./dispatch.ts";

/**
 * Deletes a session for good: its subagents' threads and then its own (the
 * engine stops their work and purges their records), then its chat folder.
 * Claude's own transcript, which the folder only links to, stays.
 */
export const deleteSession = (
  deps: SessionsDeps,
  input: { readonly id: SessionId },
) =>
  Effect.gen(function* () {
    const threads = yield* deps.engine
      .sessionThreads(ThreadId.make(input.id))
      .pipe(Effect.mapError(rejected));
    if (threads.length === 0)
      return yield* new SessionError({
        reason: "not_found",
        message: "That chat no longer exists.",
      });
    yield* Effect.forEach(
      threads,
      (threadId) =>
        dispatch(deps, {
          type: "thread.delete",
          commandId: newIds.command(),
          threadId,
        }),
      { discard: true },
    );
    const folder = findChatFolder((yield* ServerConfig).chatsDir, input.id);
    if (folder === null) return;
    const fs = yield* FileSystem.FileSystem;
    yield* fs
      .remove(folder, { recursive: true })
      .pipe(Effect.mapError(rejected));
  });
