import type { ChatImportSource, ImportableChat } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { findClaudeChats } from "./claude/findClaudeChats.ts";
import { findT3Chats } from "./t3/findT3Chats.ts";

/**
 * The chats another app (`from`) has on this machine that can be imported,
 * newest first. Its files are another app's: if they can't be read, there's
 * nothing to import.
 */
export const findImportableChats = (input: {
  readonly from: ChatImportSource;
  readonly chatsDir: string;
}): Effect.Effect<ReadonlyArray<Omit<ImportableChat, "imported">>> =>
  (input.from === "t3"
    ? Effect.try(findT3Chats)
    : Effect.tryPromise(() => findClaudeChats({ chatsDir: input.chatsDir }))
  ).pipe(
    Effect.tapError((cause) =>
      Effect.logWarning(`Could not read ${input.from}'s chats`, { cause }),
    ),
    Effect.orElseSucceed(() => []),
  );
