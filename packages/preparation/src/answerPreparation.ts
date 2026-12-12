import type { PreparationEvent } from "./PreparationEvent.ts";
import type { PreparationModel } from "./PreparationModel.ts";

/** Where the desktop app's server asks for a new chat's preparation. */
export const PREPARATION_PATH = "/v1/prepare";

/** The app refuses prompts over 120,000 characters; this leaves room for JSON. */
const MAX_BODY_BYTES = 1_000_000;

/** A call that takes longer than this has failed anyway: the user moved on. */
const TIMEOUT_MS = 30_000;

const reply = (status: number, body: object) => Response.json(body, { status });

/**
 * Answers `POST /v1/prepare`: `{prompt, schema}` in, `{answer}` out, or
 * `{message}` with an error status. It needs no sign-in, so the
 * new-chat page works for everyone; the model, its output length and the
 * key's own spending cap bound what a caller can do with it.
 */
export const answerPreparation = async (
  request: Request,
  model: PreparationModel | undefined,
  log: (event: PreparationEvent) => void,
): Promise<Response> => {
  if (new URL(request.url).pathname !== PREPARATION_PATH)
    return reply(404, { message: "Not found." });

  if (request.method !== "POST") return reply(405, { message: "Use POST." });

  if (!model) return reply(503, { message: "Preparation isn't set up here." });

  const question = await readQuestion(request);
  if (!question)
    return reply(400, { message: "Expected {prompt, schema} as JSON." });

  // Stop the model's call if the app gives up first.
  const signal = AbortSignal.any([
    request.signal,
    AbortSignal.timeout(TIMEOUT_MS),
  ]);

  const started = Date.now();

  try {
    const answer = await model(question, signal);
    log({ event: "prepared", ok: true, ms: Date.now() - started });
    return reply(200, { answer });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The model didn't answer.";

    log({ event: "prepared", ok: false, ms: Date.now() - started, message });
    return reply(502, { message });
  }
};

const readQuestion = async (request: Request) => {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return null;

  try {
    const body = JSON.parse(text) as {
      readonly prompt?: unknown;
      readonly schema?: unknown;
    };

    return typeof body.prompt === "string" &&
      typeof body.schema === "object" &&
      body.schema !== null &&
      !Array.isArray(body.schema)
      ? {
          prompt: body.prompt,
          schema: body.schema as Record<string, unknown>,
        }
      : null;
  } catch {
    return null;
  }
};
