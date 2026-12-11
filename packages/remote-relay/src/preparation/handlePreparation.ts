import type { IncomingMessage, ServerResponse } from "node:http";
import type { RelayEvent } from "../RelayEvent.ts";
import type { PreparationModel } from "./PreparationModel.ts";

/** Where the desktop app's server asks for a new chat's preparation. */
export const PREPARATION_PATH = "/v1/prepare";

/** The app refuses prompts over 120,000 characters; this leaves room for JSON. */
const MAX_BODY_BYTES = 1_000_000;

/** A call that takes longer than this has failed anyway: the user moved on. */
const TIMEOUT_MS = 30_000;

/**
 * Answers `POST /v1/prepare`: `{prompt, schema}` in, `{answer}` out, or
 * `{message}` with an error status. It needs no sign-in, so the
 * new-chat page works for everyone; the model, its output length and the
 * key's own spending cap bound what a caller can do with it.
 */
export const handlePreparation = async (
  request: IncomingMessage,
  response: ServerResponse,
  model: PreparationModel | undefined,
  log: (event: RelayEvent) => void,
) => {
  const reply = (status: number, body: object) =>
    response
      .writeHead(status, { "content-type": "application/json" })
      .end(JSON.stringify(body));

  if (request.method !== "POST")
    return reply(405, { message: "Use POST." });

  if (!model)
    return reply(503, { message: "Preparation isn't set up on this relay." });

  const question = await readQuestion(request);
  if (!question)
    return reply(400, { message: "Expected {prompt, schema} as JSON." });

  // Stop the model's call if the app gives up first.
  const controller = new AbortController();
  response.on("close", () => controller.abort());
  const signal = AbortSignal.any([
    controller.signal,
    AbortSignal.timeout(TIMEOUT_MS),
  ]);

  const started = Date.now();
  try {
    const answer = await model(question, signal);
    log({ event: "prepared", ok: true, ms: Date.now() - started });
    reply(200, { answer });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The model didn't answer.";
    log({ event: "prepared", ok: false, ms: Date.now() - started, message });
    if (!response.writableEnded) reply(502, { message });
  }
};

const readQuestion = async (request: IncomingMessage) => {
  const chunks: Array<Buffer> = [];
  let size = 0;

  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }

  try {
    const body = JSON.parse(Buffer.concat(chunks).toString()) as {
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
