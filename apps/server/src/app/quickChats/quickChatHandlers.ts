import type {
  QuickChatId,
  QuickChatProviderId,
} from "@mp-lb/simplcode-app";
import type { QuickChatAnswers } from "./makeQuickChatAnswers.ts";
import type { QuickChatProviders } from "./makeQuickChatProviders.ts";
import type { QuickChatsStore } from "./makeQuickChats.ts";

/** The quick chat calls, answered from their stores and the providers. */
export const quickChatHandlers = (deps: {
  readonly chats: QuickChatsStore;
  readonly providers: QuickChatProviders;
  readonly answers: QuickChatAnswers;
}) => ({
  quickChatProviders: () => deps.providers.changes,
  setQuickChatKey: (input: {
    readonly provider: QuickChatProviderId;
    readonly key: string | null;
  }) => deps.providers.setKey(input.provider, input.key),
  quickChats: () => deps.chats.summaries,
  quickChat: (input: { readonly id: QuickChatId }) => deps.chats.watch(input.id),
  sendQuickChat: deps.answers.send,
  stopQuickChat: (input: { readonly id: QuickChatId }) =>
    deps.answers.stop(input.id),
  deleteQuickChat: (input: { readonly id: QuickChatId }) =>
    deps.answers.remove(input.id),
});
