import { RequestId, SessionId } from "@mp-lb/simplcode-sessions";
import {
  SecretRequestError,
  type SecretRequestAnswerInput,
} from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vite-plus/test";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { answerSecret } from "./answerSecret.ts";

const fakeDeps = (
  answered: Array<SecretRequestAnswerInput>,
  failure?: SecretRequestError,
) =>
  ({
    engine: {
      answerSecret: (input: SecretRequestAnswerInput) =>
        failure === undefined
          ? Effect.sync(() => void answered.push(input))
          : Effect.fail(failure),
    },
  }) as unknown as SessionsDeps;

const call = {
  id: SessionId.make("thread-1"),
  requestId: RequestId.make("card-1"),
};

describe("answerSecret", () => {
  it("passes one value, several values or a decline to the card's thread", () => {
    const answered: Array<SecretRequestAnswerInput> = [];
    const deps = fakeDeps(answered);
    Effect.runSync(
      answerSecret(deps, { ...call, answer: { type: "save", value: "pw" } }),
    );
    Effect.runSync(
      answerSecret(deps, {
        ...call,
        answer: { type: "save", values: { email: "a@b.dev", password: "pw" } },
      }),
    );
    Effect.runSync(
      answerSecret(deps, { ...call, answer: { type: "decline" } }),
    );
    expect(answered).toEqual([
      {
        threadId: "thread-1",
        turnItemId: "card-1",
        answer: { type: "save", secret: "pw" },
      },
      {
        threadId: "thread-1",
        turnItemId: "card-1",
        answer: { type: "save", values: { email: "a@b.dev", password: "pw" } },
      },
      {
        threadId: "thread-1",
        turnItemId: "card-1",
        answer: { type: "decline" },
      },
    ]);
  });

  it("fails with the engine's message, never the value", () => {
    const outcome = (reason: SecretRequestError["reason"]) =>
      Effect.runSync(
        answerSecret(fakeDeps([], new SecretRequestError({ reason })), {
          ...call,
          answer: { type: "save", value: "hunter2" },
        }).pipe(Effect.flip),
      );
    expect(outcome("not_found")).toMatchObject({ reason: "not_found" });
    const stopped = outcome("agent_stopped");
    expect(stopped.reason).toBe("rejected");
    expect(stopped.message).toContain("has stopped");
    expect(JSON.stringify(stopped)).not.toContain("hunter2");
  });
});
