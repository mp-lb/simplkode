import type {
  QuickChatModel,
  QuickChatProviderId,
} from "@mp-lb/simplcode-app";
import type { QuickChatTurn } from "./QuickChatTurn.ts";

/**
 * How Simplcode talks to one quick chat provider with the user's key. Both
 * calls throw `KeyRejected` when the provider turns the key down, and an
 * `Error` with a message for people otherwise.
 */
export type QuickChatDriver = {
  readonly id: QuickChatProviderId;
  readonly name: string;
  /** The models the key can ask, for the model picker. */
  readonly listModels: (
    key: string,
    signal: AbortSignal,
  ) => Promise<ReadonlyArray<QuickChatModel>>;
  /** Asks `model` to answer the conversation, giving the answer's text as it arrives. */
  readonly streamAnswer: (input: {
    readonly key: string;
    readonly model: string;
    readonly turns: ReadonlyArray<QuickChatTurn>;
    readonly signal: AbortSignal;
  }) => AsyncIterable<string>;
};
