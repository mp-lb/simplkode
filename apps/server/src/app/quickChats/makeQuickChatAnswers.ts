import {
  type QuickChat,
  QuickChatError,
  QuickChatId,
  type QuickChatMessage,
  type QuickChatModelChoice,
} from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as FiberMap from "effect/FiberMap";
import { answerQuickChat } from "./answerQuickChat.ts";
import type { QuickChatProviders } from "./makeQuickChatProviders.ts";
import type { QuickChatsStore } from "./makeQuickChats.ts";
import { quickChatTitle } from "./quickChatTitle.ts";
import { toQuickChatTurns } from "./toQuickChatTurns.ts";

/**
 * Asks questions in quick chats and runs their answers in the background,
 * one fiber per chat, so an answer keeps arriving with no window open.
 */
export const makeQuickChatAnswers = (deps: {
  readonly chats: QuickChatsStore;
  readonly providers: QuickChatProviders;
}) =>
  Effect.gen(function* () {
    const fibers = yield* FiberMap.make<QuickChatId>();

    const send = (input: {
      readonly id: QuickChatId | null;
      readonly model: QuickChatModelChoice;
      readonly text: string;
    }) =>
      Effect.gen(function* () {
        const key = yield* deps.providers.key(input.model.provider);
        const now = new Date().toISOString();
        const question: QuickChatMessage = {
          id: crypto.randomUUID(),
          role: "user",
          text: input.text,
          createdAt: now,
          model: input.model,
          status: "done",
          error: null,
        };
        const answer: QuickChatMessage = {
          ...question,
          id: crypto.randomUUID(),
          role: "assistant",
          text: "",
          status: "streaming",
        };

        const ask = (chat: QuickChat): QuickChat => ({
          ...chat,
          model: input.model,
          updatedAt: now,
          answering: true,
          messages: [...chat.messages, question, answer],
        });

        let chat: QuickChat;

        if (input.id === null) {
          chat = ask({
            id: QuickChatId.make(crypto.randomUUID()),
            title: quickChatTitle(input.text),
            createdAt: now,
            updatedAt: now,
            model: input.model,
            answering: false,
            messages: [],
          });
          yield* deps.chats.create(chat);
        } else {
          if ((yield* deps.chats.get(input.id)).answering)
            return yield* new QuickChatError({
              reason: "failed",
              message: "Wait for the answer, or stop it, before asking again.",
            });
          chat = yield* deps.chats.update(input.id, ask);
        }

        yield* FiberMap.run(
          fibers,
          chat.id,
          answerQuickChat({
            chats: deps.chats,
            id: chat.id,
            messageId: answer.id,
            model: input.model,
            key,
            turns: toQuickChatTurns(chat.messages.slice(0, -1)),
          }),
        );

        return chat.id;
      });

    return {
      send,
      /** Stops a chat's answer, keeping what arrived. */
      stop: (id: QuickChatId) => FiberMap.remove(fibers, id),
      /** Stops a chat's answer and deletes the chat. */
      remove: (id: QuickChatId) =>
        Effect.andThen(FiberMap.remove(fibers, id), deps.chats.remove(id)),
    };
  });

export type QuickChatAnswers = Effect.Success<
  ReturnType<typeof makeQuickChatAnswers>
>;
