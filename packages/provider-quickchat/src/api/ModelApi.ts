import type { ApiModel } from "./ApiModel.ts";
import type { ChatTurn } from "./ChatTurn.ts";

/**
 * How Simplcode talks to one model API with the user's own key. Both calls
 * throw `KeyRejected` when the API turns the key down, and an `Error` with a
 * message for people otherwise.
 */
export type ModelApi = {
  /** The provider's driver kind and instance id, such as `openai`. */
  readonly id: string;
  /** The provider's name, such as "OpenAI". */
  readonly name: string;
  /** A sentence on what it is, for the integration center. */
  readonly description: string;
  /** The models the key can ask, for the model picker. */
  readonly listModels: (
    key: string,
    signal: AbortSignal,
  ) => Promise<ReadonlyArray<ApiModel>>;
  /** Asks `model` to answer the conversation, giving the answer's text as it arrives. */
  readonly streamAnswer: (input: {
    readonly key: string;
    readonly model: string;
    readonly turns: ReadonlyArray<ChatTurn>;
    readonly signal: AbortSignal;
  }) => AsyncIterable<string>;
};
