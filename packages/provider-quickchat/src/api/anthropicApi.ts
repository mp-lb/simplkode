import Anthropic from "@anthropic-ai/sdk";
import { anthropicError } from "./anthropicError.ts";
import type { ModelApi } from "./ModelApi.ts";

const name = "Anthropic";

/** The most an answer may run to, where the model allows it. */
const MAX_ANSWER_TOKENS = 64000;
/** For a model whose own limit isn't known. */
const FALLBACK_ANSWER_TOKENS = 8192;

// Each model's output limit, as the model list last gave it.
const outputLimits = new Map<string, number>();

/** Anthropic's Messages API, through its SDK. */
export const anthropicApi: ModelApi = {
  id: "anthropic",
  name,
  description: "Anthropic's Claude models, with your own API key.",
  listModels: async (key, signal) => {
    const client = new Anthropic({ apiKey: key });
    const models = [];

    try {
      for await (const model of client.models.list(
        { limit: 100 },
        { signal },
      )) {
        if (model.max_tokens !== null)
          outputLimits.set(model.id, model.max_tokens);
        models.push({ id: model.id, name: model.display_name });
      }
    } catch (error) {
      throw anthropicError(name, error);
    }

    return models;
  },
  streamAnswer: async function* ({ key, model, turns, signal }) {
    const client = new Anthropic({ apiKey: key });

    try {
      const stream = client.messages.stream(
        {
          model,
          max_tokens: Math.min(
            MAX_ANSWER_TOKENS,
            outputLimits.get(model) ?? FALLBACK_ANSWER_TOKENS,
          ),
          messages: turns.map((turn) => ({
            role: turn.role,
            content: turn.text,
          })),
        },
        { signal },
      );

      for await (const event of stream) {
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        )
          yield event.delta.text;
      }

      const message = await stream.finalMessage();
      if (message.stop_reason === "refusal")
        throw new Error("Claude declined to answer this.");
    } catch (error) {
      throw anthropicError(name, error);
    }
  },
};
