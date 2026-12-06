import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { QuickChat } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { QuickChatFile } from "./QuickChatFile.ts";
import { toQuickChatFile } from "./toQuickChatFile.ts";

const encodeFile = Schema.encodeSync(QuickChatFile);

/**
 * Writes a quick chat to `<folder>/<id>.json`, through a temporary file so
 * a crash part way never leaves half a chat.
 */
export const writeQuickChat = (folder: string, chat: QuickChat) =>
  Effect.promise(async () => {
    await mkdir(folder, { recursive: true });
    const path = join(folder, `${chat.id}.json`);
    const temporary = `${path}.tmp`;
    const json = JSON.stringify(encodeFile(toQuickChatFile(chat)), null, 2);
    await writeFile(temporary, `${json}\n`);
    await rename(temporary, path);
  });
