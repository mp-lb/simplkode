import {
  SessionId,
  type Access,
  type ModelChoice,
  type Prompt,
} from "@mp-lb/simplkode-sessions";
import { MessageId, type ThreadId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import { createChatFolder } from "../../chats/createChatFolder.ts";
import { writeInstructions } from "../../chats/writeInstructions.ts";
import { ServerConfig } from "../../config.ts";
import { commandIdFor } from "../commandIdFor.ts";
import { newIds } from "../newIds.ts";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { accessToRuntimeMode } from "../translate/accessToRuntimeMode.ts";
import { firstLine } from "../translate/firstLine.ts";
import { toModelSelection } from "../translate/toModelSelection.ts";
import { refusePlanCommand } from "./refusePlanCommand.ts";
import { refuseRelativeFolders } from "./refuseRelativeFolders.ts";
import { resolveAttachments } from "./resolveAttachments.ts";

/** What starting a session takes; `id` is the client's, when it made one. */
export interface StartInput {
  readonly id?: SessionId | undefined;
  readonly prompt: Prompt;
  readonly model: ModelChoice;
  readonly access?: Access | undefined;
  readonly instructions?: string | undefined;
  readonly folders?: ReadonlyArray<string> | undefined;
  readonly title?: string | undefined;
}

/**
 * Makes a session as `threadId`: its chat folder, any instructions, and the
 * engine's thread with the first prompt.
 */
export const launchSession = (
  deps: SessionsDeps,
  input: StartInput,
  threadId: ThreadId,
) =>
  Effect.gen(function* () {
    yield* refusePlanCommand(input.prompt);
    yield* refuseRelativeFolders(input.folders);
    const modelSelection = yield* toModelSelection(
      deps.engine.providers,
      input.model,
    );
    const attachments = yield* resolveAttachments(
      deps,
      input.prompt.attachments,
    );
    const config = yield* ServerConfig;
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
        commandId: commandIdFor(input.id, "start"),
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
        modelSelection,
        runtimeMode: accessToRuntimeMode(input.access ?? "full"),
        interactionMode: "default",
        folder,
        initialMessage: {
          messageId:
            input.id === undefined
              ? newIds.message()
              : MessageId.make(`${input.id}:first`),
          text: input.prompt.text,
          attachments,
        },
      })
      .pipe(Effect.mapError(rejected));

    return SessionId.make(threadId);
  });
