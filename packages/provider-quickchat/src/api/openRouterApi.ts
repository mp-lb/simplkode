import { fetchJson } from "./fetchJson.ts";
import type { ModelApi } from "./ModelApi.ts";
import { streamChatCompletion } from "./streamChatCompletion.ts";

const name = "OpenRouter";

/**
 * OpenRouter, which offers many providers' models with one key. Its model
 * list is public, so the key is checked against its own key endpoint.
 */
export const openRouterApi: ModelApi = {
  id: "openrouter",
  name,
  description: "Many providers' models through one OpenRouter API key.",
  listModels: async (key, signal) => {
    await fetchJson({
      provider: name,
      url: "https://openrouter.ai/api/v1/key",
      key,
      signal,
    });

    const body = (await fetchJson({
      provider: name,
      url: "https://openrouter.ai/api/v1/models",
      key,
      signal,
    })) as {
      data?: ReadonlyArray<{
        id: string;
        name?: string;
        architecture?: { output_modalities?: ReadonlyArray<string> };
      }>;
    };

    // Text answers only; image generators can't take part in a chat.
    return (body.data ?? [])
      .filter(
        (model) =>
          model.architecture?.output_modalities?.includes("text") ?? true,
      )
      .map((model) => ({ id: model.id, name: model.name ?? model.id }));
  },
  streamAnswer: ({ key, model, turns, signal }) =>
    streamChatCompletion({
      provider: name,
      url: "https://openrouter.ai/api/v1/chat/completions",
      key,
      model,
      turns,
      signal,
    }),
};
