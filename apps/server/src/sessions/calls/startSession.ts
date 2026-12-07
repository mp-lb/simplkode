import {
  SessionId,
  type Access,
  type ModelChoice,
  type Prompt,
} from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import { createChatFolder } from "../../chats/createChatFolder.ts";
import { writeInstructions } from "../../chats/writeInstructions.ts";
import { ServerConfig } from "../../config.ts";
import { newIds } from "../newIds.ts";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { accessToRuntimeMode } from "../translate/accessToRuntimeMode.ts";
import { firstLine } from "../translate/firstLine.ts";
import { toModelSelection } from "../translate/toModelSelection.ts";
import { refusePlanCommand } from "./refusePlanCommand.ts";
import { refuseRelativeFolders } from "./refuseRelativeFolders.ts";
import { resolveAttachments } from "./resolveAttachments.ts";

/**
 * Starts a session in its own chat folder (see chats/createChatFolder.ts),
 * with any instructions written where its agent reads them. Its `folders`
 * are recorded there too, and become its agent's extra working folders on
 * every turn (see engine/providerSessions/RuntimePolicy.ts).
 */
export const startSession = (
  deps: SessionsDeps,
  input: {
    readonly prompt: Prompt;
    readonly model: ModelChoice;
    readonly access?: Access | undefined;
    readonly instructions?: string | undefined;
    readonly folders?: ReadonlyArray<string> | undefined;
    readonly title?: string | undefined;
  },
) =>
  Effect.gen(function* () {
    yield* refusePlanCommand(input.prompt);
    yield* refuseRelativeFolders(input.folders);
    const attachments = yield* resolveAttachments(
      deps,
      input.prompt.attachments,
    );
    const config = yield* ServerConfig;
    const threadId = newIds.thread();
    const folder = yield* createChatFolder({
      chatsDir: config.chatsDir,
      provider: input.model.provider,
      sessionId: SessionId.make(threadId),
      createdAt: new Date().toISOString(),
      folders: input.folders,
    });
    if (input.instructions?.trim())
      yield* writeInstructions(folder, input.instructions);

    yield* deps.engine
      .launchThread({
        commandId: newIds.command(),
        createdBy: "user",
        creationSource: "web",
        threadId,
        title:
          input.title?.trim() ||
          firstLine(input.prompt.text, 80) ||
          attachments[0]?.name ||
          "New session",
        // No model titles it: clients name sessions themselves (the desktop
        // app's organizer picks a title before the session starts).
        generateTitle: false,
        modelSelection: toModelSelection(input.model),
        runtimeMode: accessToRuntimeMode(input.access ?? "full"),
        interactionMode: "default",
        folder,
        initialMessage: {
          messageId: newIds.message(),
          text: input.prompt.text,
          attachments,
        },
      })
      .pipe(Effect.mapError(rejected));

    return SessionId.make(threadId);
  });
