import * as Effect from "effect/Effect";
import type { ChatTurn } from "../api/ChatTurn.ts";
import type { ModelApi } from "../api/ModelApi.ts";

/** A whole answer at once, for one-off questions. Rejects as the API does. */
export const collectAnswer = (input: {
  readonly api: ModelApi;
  readonly key: string;
  readonly model: string;
  readonly turns: ReadonlyArray<ChatTurn>;
}) =>
  Effect.tryPromise({
    try: async (signal) => {
      let text = "";
      for await (const chunk of input.api.streamAnswer({ ...input, signal }))
        text += chunk;
      return text;
    },
    catch: (error) => error,
  });
