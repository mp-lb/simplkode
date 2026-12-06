import * as Option from "effect/Option";
import * as Stream from "effect/Stream";
import type { ProviderAdapterTurnInput } from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ModelApi } from "../../api/ModelApi.ts";
import { toChatTurns } from "./toChatTurns.ts";

/**
 * The model's answer to a turn, as it arrives. Quick chats send text only,
 * so a message with attachments is refused rather than sent without them.
 */
export const answerStream = (input: {
  readonly api: ModelApi;
  readonly key: Option.Option<string>;
  readonly turn: ProviderAdapterTurnInput;
  readonly signal: AbortSignal;
}): Stream.Stream<string, unknown> => {
  const { api, key, turn } = input;
  if (turn.message.attachments.length > 0)
    return Stream.fail(
      new Error(
        "Quick chats can't read attachments. Send your message as text instead.",
      ),
    );
  if (Option.isNone(key))
    return Stream.fail(
      new Error(
        `No ${api.name} API key is saved. Add one in the integration center.`,
      ),
    );
  return Stream.fromAsyncIterable(
    api.streamAnswer({
      key: key.value,
      model: turn.modelSelection.model,
      turns: toChatTurns(turn.conversation ?? [], turn.message.text),
      signal: input.signal,
    }),
    (error) => error,
  );
};
