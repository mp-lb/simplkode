// @effect-diagnostics nodeBuiltinImport:off
import * as NodeOS from "node:os";

import {
  SessionError,
  SessionId,
  type Access,
  type ModelChoice,
} from "@mp-lb/simplkode-sessions";
import {
  claudeTranscriptMessages,
  claudeTranscriptPath,
  retargetClaudeTranscript,
} from "@mp-lb/simplkode-provider-claude/server";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import { createChatFolder } from "../../chats/createChatFolder.ts";
import { ServerConfig } from "../../config.ts";
import { newIds } from "../newIds.ts";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { accessToRuntimeMode } from "../translate/accessToRuntimeMode.ts";
import { firstLine } from "../translate/firstLine.ts";
import { toModelSelection } from "../translate/toModelSelection.ts";

/**
 * Starts a session from a Claude Code transcript. The copy goes where Claude
 * looks for the new session's own transcript, renamed to the new session, so
 * the first prompt resumes it; the earlier messages become the session's history.
 */
export const importSession = (
  deps: SessionsDeps,
  input: {
    readonly transcript: string;
    readonly model: ModelChoice;
    readonly title?: string | undefined;
    readonly access?: Access | undefined;
  },
) =>
  Effect.gen(function* () {
    if (input.model.provider !== "claude") {
      return yield* new SessionError({
        reason: "rejected",
        message: "Only Claude conversations can be imported.",
      });
    }
    const modelSelection = yield* toModelSelection(
      deps.engine.providers,
      input.model,
    );
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const source = yield* fs.readFileString(input.transcript).pipe(
      Effect.mapError(
        () =>
          new SessionError({
            reason: "not_found",
            message: `No Claude conversation at ${input.transcript}.`,
          }),
      ),
    );
    const messages = claudeTranscriptMessages(source);
    if (messages.length === 0) {
      return yield* new SessionError({
        reason: "rejected",
        message: "That Claude conversation has no messages.",
      });
    }

    const config = yield* ServerConfig;
    const threadId = newIds.thread();
    const sessionId = SessionId.make(threadId);
    const work = yield* createChatFolder({
      chatsDir: config.chatsDir,
      provider: input.model.provider,
      sessionId,
      createdAt: new Date().toISOString(),
    });
    const copy = claudeTranscriptPath({
      cwd: work,
      sessionId,
      home: NodeOS.homedir(),
      configDir: process.env.CLAUDE_CONFIG_DIR,
    });
    yield* fs.makeDirectory(path.dirname(copy), { recursive: true });
    yield* fs.writeFileString(
      copy,
      retargetClaudeTranscript(source, sessionId),
    );

    yield* deps.engine
      .launchThread({
        commandId: newIds.command(),
        createdBy: "user",
        creationSource: "web",
        threadId,
        title:
          input.title ??
          (firstLine(messages.find((m) => m.role === "user")?.text ?? "", 80) ||
            "Imported session"),
        titleRenamed: true,
        modelSelection,
        runtimeMode: accessToRuntimeMode(input.access ?? "full"),
        interactionMode: "default",
        folder: work,
      })
      .pipe(Effect.mapError(rejected));
    yield* deps.engine
      .writeHistory({
        threadId,
        notice:
          "Imported from an earlier Claude conversation. Claude remembers all of it; only the messages are shown here.",
        messages,
      })
      .pipe(Effect.mapError(rejected));

    return sessionId;
  }).pipe(
    Effect.catchTag("PlatformError", (error) => Effect.fail(rejected(error))),
  );
