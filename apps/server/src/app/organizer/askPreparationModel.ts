import * as Effect from "effect/Effect";

/**
 * The hosted relay answers preparation calls with the app's own model and
 * key. SIMPLKODE_PREPARATION_URL points elsewhere, such as the relay
 * `zap up` runs (http://127.0.0.1:4790/v1/prepare).
 */
const preparationUrl = () =>
  process.env.SIMPLKODE_PREPARATION_URL ??
  "https://relay.simplkode.com/v1/prepare";

/** Its first call can wait for the relay to start; past this, give up. */
const TIMEOUT_MS = 30_000;

/**
 * Asks the preparation model one JSON question, through the relay, and
 * returns its answer held to `schema`. Fails with what went wrong.
 */
export const askPreparationModel = (
  prompt: string,
  schema: Record<string, unknown>,
) =>
  Effect.tryPromise({
    try: async (signal) => {
      const response = await fetch(preparationUrl(), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt, schema }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      });

      const body = (await response.json().catch(() => null)) as {
        readonly answer?: unknown;
        readonly message?: string;
      } | null;

      if (!response.ok || body === null)
        throw new Error(
          body?.message ?? `Preparation failed (${response.status}).`,
        );

      return body.answer;
    },
    catch: (cause) =>
      cause instanceof Error
        ? cause
        : new Error("Preparation couldn't reach its model."),
  });
