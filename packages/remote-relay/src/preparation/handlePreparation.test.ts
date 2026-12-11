import { afterEach, describe, expect, it } from "vitest";
import type { RelayEvent } from "../RelayEvent.ts";
import { startRelay } from "../startRelay.ts";
import type { PreparationModel } from "./PreparationModel.ts";

const cleanups: Array<() => unknown> = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

const relay = async (preparation?: PreparationModel) => {
  const events: Array<RelayEvent> = [];

  const started = await startRelay({
    verifyToken: async () => null,
    preparation,
    log: (event) => events.push(event),
  });

  cleanups.push(() => started.stop());
  return { url: `http://127.0.0.1:${started.port}/v1/prepare`, events };
};

const post = async (url: string, body: unknown) => {
  const response = await fetch(url, {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

  return { status: response.status, body: (await response.json()) as unknown };
};

const question = { prompt: "Label this", schema: { type: "object" } };

describe("preparation", () => {
  it("answers with the model's JSON, and logs how long it took", async () => {
    const asked: Array<unknown> = [];

    const { url, events } = await relay(async (q) => {
      asked.push(q);
      return { label: "fix login" };
    });

    expect(await post(url, question)).toEqual({
      status: 200,
      body: { answer: { label: "fix login" } },
    });

    expect(asked).toEqual([question]);
    expect(events).toMatchObject([{ event: "prepared", ok: true }]);
  });

  it("says what went wrong when the model fails", async () => {
    const { url, events } = await relay(async () => {
      throw new Error("Out of credits");
    });

    expect(await post(url, question)).toEqual({
      status: 502,
      body: { message: "Out of credits" },
    });

    expect(events).toMatchObject([
      { event: "prepared", ok: false, message: "Out of credits" },
    ]);
  });

  it("refuses a body without a prompt and schema", async () => {
    const { url } = await relay(async () => ({}));

    expect((await post(url, { prompt: "hi" })).status).toBe(400);
    expect((await post(url, "not json")).status).toBe(400);
  });

  it("refuses calls when it has no model", async () => {
    const { url } = await relay();

    expect((await post(url, question)).status).toBe(503);
  });
});
