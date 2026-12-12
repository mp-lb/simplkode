// @effect-diagnostics nodeBuiltinImport:off
import * as NodeOS from "node:os";

import type { ProviderId, SessionId } from "@mp-lb/simplkode-sessions";
import { claudeTranscriptPath } from "@mp-lb/simplkode-provider-claude/server";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

/** The version of `chat.json`'s shape. Raise it when the shape changes. */
const CHAT_FILE_VERSION = 2;

/**
 * Makes a chat's folder, `chats/<provider>/<session id>/`:
 * - `chat.json`: what the chat is (written once), including the folders
 *   it works in besides its own (see `readChatFolders`);
 * - `work/`: the agent's working folder;
 * - `attachments/`: what was sent in the chat;
 * - `claude.jsonl`: for Claude, a link to Claude's own transcript.
 * Returns the working folder.
 */
export const createChatFolder = (input: {
  readonly chatsDir: string;
  readonly provider: ProviderId;
  readonly sessionId: SessionId;
  readonly createdAt: string;
  /** Absolute paths the agent works in besides its own folder: the chat's repos. */
  readonly folders?: ReadonlyArray<string> | undefined;
}) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const folder = path.join(input.chatsDir, input.provider, input.sessionId);
    const work = path.join(folder, "work");

    yield* fs.makeDirectory(work, { recursive: true });
    yield* fs.makeDirectory(path.join(folder, "attachments"), {
      recursive: true,
    });
    yield* fs.writeFileString(
      path.join(folder, "chat.json"),
      `${JSON.stringify(
        {
          version: CHAT_FILE_VERSION,
          id: input.sessionId,
          provider: input.provider,
          createdAt: input.createdAt,
          folders: input.folders ?? [],
        },
        null,
        2,
      )}\n`,
    );
    // Already there when a start is tried again after failing part way.
    const link = path.join(folder, "claude.jsonl");
    if (input.provider === "claude" && !(yield* fs.exists(link))) {
      yield* fs.symlink(
        claudeTranscriptPath({
          cwd: work,
          sessionId: input.sessionId,
          home: NodeOS.homedir(),
          configDir: process.env.CLAUDE_CONFIG_DIR,
        }),
        link,
      );
    }

    return work;
  }).pipe(Effect.orDie);
