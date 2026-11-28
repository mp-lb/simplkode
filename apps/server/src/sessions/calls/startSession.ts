import {
  SessionId,
  type Access,
  type ModelChoice,
  type Prompt,
} from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import { ServerConfig } from "../../config.ts";
import { newIds } from "../newIds.ts";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { accessToRuntimeMode } from "../translate/accessToRuntimeMode.ts";
import { firstLine } from "../translate/firstLine.ts";
import { toModelSelection } from "../translate/toModelSelection.ts";
import { refusePlanCommand } from "./refusePlanCommand.ts";
import { resolveAttachments } from "./resolveAttachments.ts";

/**
 * Starts a session in its own hidden folder. The engine needs a project per
 * thread, so every session belongs to its scratch project, which users never see.
 */
export const startSession = (
  deps: SessionsDeps,
  input: {
    readonly prompt: Prompt;
    readonly model: ModelChoice;
    readonly access?: Access | undefined;
  },
) =>
  Effect.gen(function* () {
    yield* refusePlanCommand(input.prompt);
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const attachments = yield* resolveAttachments(
      deps,
      input.prompt.attachments,
    );
    const config = yield* ServerConfig;
    const project = yield* deps.engine.ensureScratchProject.pipe(
      Effect.mapError(rejected),
    );
    const threadId = newIds.thread();
    const folder = path.join(config.baseDir, "sessions", threadId);
    yield* fs.makeDirectory(folder, { recursive: true }).pipe(Effect.orDie);

    yield* deps.engine
      .launchThread({
        commandId: newIds.command(),
        createdBy: "user",
        creationSource: "web",
        threadId,
        projectId: project.projectId,
        title:
          firstLine(input.prompt.text, 80) ||
          attachments[0]?.name ||
          "New session",
        generateTitle: true,
        modelSelection: toModelSelection(input.model),
        runtimeMode: accessToRuntimeMode(input.access ?? "full"),
        interactionMode: "default",
        workspaceStrategy: { type: "existing_worktree", worktreePath: folder },
        initialMessage: {
          messageId: newIds.message(),
          text: input.prompt.text,
          attachments,
        },
      })
      .pipe(Effect.mapError(rejected));

    return SessionId.make(threadId);
  });
