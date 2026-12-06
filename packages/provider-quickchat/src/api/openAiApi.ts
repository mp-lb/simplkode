import { fetchJson } from "./fetchJson.ts";
import { isOpenAiChatModel } from "./isOpenAiChatModel.ts";
import type { ModelApi } from "./ModelApi.ts";
import { streamChatCompletion } from "./streamChatCompletion.ts";

const name = "OpenAI";

/** OpenAI's API, through chat completions. */
export const openAiApi: ModelApi = {
  id: "openai",
  name,
  description: "OpenAI's GPT models, with your own API key.",
  listModels: async (key, signal) => {
    const body = (await fetchJson({
      provider: name,
      url: "https://api.openai.com/v1/models",
      key,
      signal,
    })) as { data?: ReadonlyArray<{ id: string; created?: number }> };

    // Newest first, as OpenAI lists no order of its own.
    return (body.data ?? [])
      .filter((model) => isOpenAiChatModel(model.id))
      .toSorted((a, b) => (b.created ?? 0) - (a.created ?? 0))
      .map((model) => ({ id: model.id, name: model.id }));
  },
  streamAnswer: ({ key, model, turns, signal }) =>
    streamChatCompletion({
      provider: name,
      url: "https://api.openai.com/v1/chat/completions",
      key,
      model,
      turns,
      signal,
    }),
};
