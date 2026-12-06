import { readSseData } from "./readSseData.ts";
import { responseError } from "./responseError.ts";
import type { QuickChatTurn } from "./QuickChatTurn.ts";

/**
 * Streams an answer from an OpenAI-style chat completions endpoint, as
 * OpenAI and OpenRouter both offer, giving its text as it arrives.
 */
export async function* streamChatCompletion(input: {
  readonly provider: string;
  readonly url: string;
  readonly key: string;
  readonly model: string;
  readonly turns: ReadonlyArray<QuickChatTurn>;
  readonly signal: AbortSignal;
}): AsyncGenerator<string> {
  const response = await fetch(input.url, {
    method: "POST",
    signal: input.signal,
    headers: {
      authorization: `Bearer ${input.key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: input.model,
      stream: true,
      messages: input.turns.map((turn) => ({
        role: turn.role,
        content: turn.text,
      })),
    }),
  });

  if (!response.ok || !response.body)
    throw await responseError(input.provider, response);

  for await (const data of readSseData(response.body)) {
    if (data === "[DONE]") return;

    const event = JSON.parse(data) as {
      error?: { message?: string };
      choices?: ReadonlyArray<{ delta?: { content?: string | null } }>;
    };

    // OpenRouter reports a failure part way through as an event.
    if (event.error)
      throw new Error(
        `${input.provider} stopped: ${event.error.message ?? "unknown error"}`,
      );

    const text = event.choices?.[0]?.delta?.content;
    if (text) yield text;
  }
}
