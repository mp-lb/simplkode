import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { QuickChat } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { fromQuickChatFile } from "./fromQuickChatFile.ts";
import { QuickChatFile } from "./QuickChatFile.ts";

const decodeFile = Schema.decodeUnknownOption(
  Schema.fromJsonString(QuickChatFile),
);

/**
 * Every quick chat stored in `folder`. A missing folder holds none, and a
 * file that can't be read is skipped with a warning rather than lost.
 */
export const readQuickChats = (folder: string) =>
  Effect.promise(async () => {
    const names = await readdir(folder).catch(() => []);
    const chats: QuickChat[] = [];

    for (const name of names) {
      if (!name.endsWith(".json")) continue;

      const text = await readFile(join(folder, name), "utf8").catch(() => null);
      const file = text === null ? undefined : decodeFile(text);

      if (file?._tag === "Some") chats.push(fromQuickChatFile(file.value));
      else console.warn(`Skipped an unreadable quick chat: ${name}`);
    }

    return chats;
  });
