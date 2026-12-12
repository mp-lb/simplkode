import { describe, expect, it } from "vitest";
import { answerPreparation } from "./answerPreparation.ts";
import type { PreparationEvent } from "./PreparationEvent.ts";
import type { PreparationModel } from "./PreparationModel.ts";

const question = { prompt: "Label this", schema: { type: "object" } };

const ask = async (
  model: PreparationModel | undefined,
  body: unknown,
  init: { readonly path?: string; readonly method?: string } = {},
) => {
  const events: Array<PreparationEvent> = [];
  const method = init.method ?? "POST";

  const response = await answerPreparation(
    new Request(`https://prepare.test${init.path ?? "/v1/prepare"}`, {
      method,
      body:
        method === "POST"
          ? typeof body === "string"
            ? body
            : JSON.stringify(body)
          : null,
    }),
    model,
    (event) => events.push(event),
  );

  return {
    status: response.status,
    body: (await response.json()) as unknown,
    events,
  };
};

describe("answerPreparation", () => {
  it("answers with the model's JSON, and logs how long it took", async () => {
    const asked: Array<unknown> = [];

    const result = await ask(async (q) => {
      asked.push(q);
      return { label: "fix login" };
    }, question);

    expect(result).toMatchObject({
      status: 200,
      body: { answer: { label: "fix login" } },
    });

    expect(asked).toEqual([question]);
    expect(result.events).toMatchObject([{ event: "prepared", ok: true }]);
  });

  it("says what went wrong when the model fails", async () => {
    const result = await ask(async () => {
      throw new Error("Out of credits");
    }, question);

    expect(result).toMatchObject({
      status: 502,
      body: { message: "Out of credits" },
    });

    expect(result.events).toMatchObject([
      { event: "prepared", ok: false, message: "Out of credits" },
    ]);
  });

  it("refuses a body without a prompt and schema", async () => {
    const model = async () => ({});

    expect((await ask(model, { prompt: "hi" })).status).toBe(400);
    expect((await ask(model, "not json")).status).toBe(400);
  });

  it("refuses calls when it has no model", async () => {
    expect((await ask(undefined, question)).status).toBe(503);
  });

  it("only answers POST on its path", async () => {
    const model = async () => ({});

    expect((await ask(model, question, { path: "/" })).status).toBe(404);
    expect((await ask(model, null, { method: "GET" })).status).toBe(405);
  });
});
