import type { PreparationModel } from "./PreparationModel.ts";

/** Chosen for speed and price: preparation runs while the user types. */
const MODEL = "anthropic/claude-haiku-5.5";

/** A preparation answer is a few hundred tokens; this only stops runaways. */
const MAX_TOKENS = 2048;

/**
 * The preparation model on OpenRouter, paid for with our own key. Thinking
 * is off and the fastest provider answers, since every call holds up the
 * new-chat page.
 */
export const openRouterPreparationModel =
  (apiKey: string): PreparationModel =>
  async ({ prompt, schema }, signal) => {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        signal,
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
          "x-title": "simplkode",
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [{ role: "user", content: prompt }],
          max_tokens: MAX_TOKENS,
          reasoning: { effort: "none" },
          response_format: {
            type: "json_schema",
            json_schema: { name: "answer", strict: true, schema },
          },
          provider: { sort: "latency", require_parameters: true },
        }),
      },
    );

    const body = (await response.json().catch(() => null)) as {
      readonly error?: { readonly message?: string };
      readonly choices?: ReadonlyArray<{
        readonly message?: { readonly content?: string | null };
      }>;
    } | null;

    if (!response.ok)
      throw new Error(
        body?.error?.message ?? `OpenRouter answered ${response.status}.`,
      );

    const content = body?.choices?.[0]?.message?.content;
    if (typeof content !== "string")
      throw new Error("The preparation model gave no answer.");

    return JSON.parse(content) as unknown;
  };
