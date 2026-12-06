import { rm } from "node:fs/promises";
import { join } from "node:path";
import {
  type QuickChat,
  QuickChatError,
  type QuickChatId,
} from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";
import { readQuickChats } from "./readQuickChats.ts";
import { toQuickChatSummary } from "./toQuickChatSummary.ts";
import { writeQuickChat } from "./writeQuickChat.ts";

const notFound = () =>
  new QuickChatError({
    reason: "not_found",
    message: "That quick chat no longer exists.",
  });

/**
 * The quick chats, one JSON file each in `quick-chats` in the data folder,
 * kept in memory so the list and each chat can be followed live.
 */
export const makeQuickChats = (dataDir: string) =>
  Effect.gen(function* () {
    const folder = join(dataDir, "quick-chats");
    const loaded = yield* readQuickChats(folder);
    const current = yield* SubscriptionRef.make<ReadonlyMap<QuickChatId, QuickChat>>(
      new Map(loaded.map((chat) => [chat.id, chat])),
    );
    // One write at a time, so a slow write can't land after a newer one.
    const writes = yield* Semaphore.make(1);

    const persist = (chat: QuickChat) =>
      writes.withPermits(1)(writeQuickChat(folder, chat));

    const get = (id: QuickChatId) =>
      Effect.flatMap(SubscriptionRef.get(current), (chats) => {
        const chat = chats.get(id);
        return chat ? Effect.succeed(chat) : Effect.fail(notFound());
      });

    /**
     * Changes a chat in memory, and on disk unless `persisted` is false
     * (for an answer's text as it arrives). Gives the changed chat.
     */
    const update = (
      id: QuickChatId,
      change: (chat: QuickChat) => QuickChat,
      options: { readonly persisted?: boolean } = {},
    ) =>
      Effect.gen(function* () {
        const changed = yield* SubscriptionRef.modify(current, (chats) => {
          const chat = chats.get(id);
          if (!chat) return [undefined, chats] as const;
          const next = change(chat);
          return [next, new Map(chats).set(id, next)] as const;
        });
        if (!changed) return yield* notFound();
        if (options.persisted ?? true) yield* persist(changed);
        return changed;
      });

    return {
      get,
      update,
      /** Adds a new chat and stores it. */
      create: (chat: QuickChat) =>
        Effect.andThen(
          SubscriptionRef.update(current, (chats) =>
            new Map(chats).set(chat.id, chat),
          ),
          persist(chat),
        ),
      /** Every chat without its messages, most recently updated first. */
      summaries: SubscriptionRef.changes(current).pipe(
        Stream.map((chats) =>
          [...chats.values()]
            .map(toQuickChatSummary)
            .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        ),
      ),
      /** One chat, whenever it changes, until it's deleted. */
      watch: (id: QuickChatId) =>
        Stream.unwrap(
          Effect.as(
            get(id),
            SubscriptionRef.changes(current).pipe(
              Stream.map((chats) => chats.get(id)),
              Stream.takeWhile((chat) => chat !== undefined),
              Stream.map((chat) => chat!),
              Stream.changesWith((a, b) => a === b),
            ),
          ),
        ),
      /** Forgets a chat and deletes its file. */
      remove: (id: QuickChatId) =>
        Effect.andThen(
          SubscriptionRef.update(current, (chats) => {
            const next = new Map(chats);
            next.delete(id);
            return next;
          }),
          writes.withPermits(1)(
            Effect.promise(() => rm(join(folder, `${id}.json`), { force: true })),
          ),
        ),
    };
  });

export type QuickChatsStore = Effect.Success<ReturnType<typeof makeQuickChats>>;
