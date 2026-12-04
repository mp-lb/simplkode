import type { IntegrationAction, IntegrationEvent } from "@mp-lb/simplcode-app";
import { IntegrationFailed, type ProviderState } from "@mp-lb/simplcode-integration-core";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { describe, expect, it } from "vitest";
import type { IntegrationEngine } from "./IntegrationEngine.ts";
import { makePrompts, type Prompts } from "./makePrompts.ts";
import { runIntegration } from "./runIntegration.ts";

const ready: ProviderState = {
  installed: true,
  version: "1.2.3",
  signedIn: true,
  ready: true,
  message: null,
};

const engineWith = (overrides: Partial<IntegrationEngine>): IntegrationEngine => ({
  providerStates: Stream.empty,
  checkProvider: () => Effect.succeed(ready),
  testProvider: () => Effect.succeed(ready),
  signInProvider: () => Effect.void,
  signOutProvider: () => Effect.void,
  ...overrides,
});

/**
 * Runs an Antigravity action whose steps reach only the engine, answering
 * each prompt with `answer`.
 */
const run = (engine: IntegrationEngine, action: IntegrationAction, answer = "") => {
  const prompts: Prompts = makePrompts();
  let runId = "";
  // Testing and signing in reach only the engine, so need no server services.
  const events = runIntegration({ engine, prompts }, "antigravity", action) as Stream.Stream<IntegrationEvent>;
  return Effect.runPromise(
    events.pipe(
      Stream.tap((event) => {
        if (event._tag === "started") runId = event.runId;
        return event._tag === "prompt" ? prompts.answer(runId, event.promptId, answer) : Effect.void;
      }),
      Stream.runCollect,
    ),
  );
};

describe("runIntegration", () => {
  it("tests a ready provider: started, progress, then done", async () => {
    const events = await run(engineWith({}), "test");
    expect(events.map((event) => event._tag)).toEqual(["started", "progress", "done"]);
    expect(events.at(-1)).toEqual({ _tag: "done", message: "Antigravity is ready (version 1.2.3)." });
  });

  it("fails a test with the provider's own reason", async () => {
    const engine = engineWith({
      testProvider: () => Effect.succeed({ ...ready, ready: false, message: "Sign in to Google." }),
    });
    expect((await run(engine, "test")).at(-1)).toEqual({ _tag: "failed", message: "Sign in to Google." });
  });

  it("asks through prompts and carries on with the answer", async () => {
    const engine = engineWith({
      signInProvider: (_id, _owner, talk) =>
        Effect.gen(function* () {
          const code = yield* talk.ask({ label: "Code", secret: false });
          if (code !== "1234") return yield* new IntegrationFailed({ message: "Wrong code." });
        }),
    });
    const events = await run(engine, "signIn", "1234");
    expect(events.map((event) => event._tag)).toEqual(["started", "prompt", "done"]);
    expect((await run(engine, "signIn", "0000")).at(-1)).toEqual({ _tag: "failed", message: "Wrong code." });
  });
});
