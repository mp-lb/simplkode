import {
  ProviderId,
  type SessionError,
  SessionId,
} from "@mp-lb/simplkode-sessions";
import type { CommandId } from "@mp-lb/simplkode-contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { describe, expect, it } from "vite-plus/test";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { alreadyDone } from "./alreadyDone.ts";
import { sendPrompt } from "./sendPrompt.ts";
import { startSession } from "./startSession.ts";

// An engine that knows the receipts in `receipts` and the sessions in
// `sessions`, and records every command it's sent.
const fakeDeps = (input: {
  readonly receipts?: Record<string, "accepted" | "rejected">;
  readonly sessions?: ReadonlyArray<string>;
  readonly dispatched?: Array<unknown>;
}) =>
  ({
    engine: {
      receipt: (commandId: CommandId) =>
        Effect.succeed(
          input.receipts?.[commandId] === undefined
            ? Option.none()
            : Option.some({
                commandId,
                threadId: "thread-1",
                commandType: "message.dispatch",
                acceptedAt: DateTime.nowUnsafe(),
                resultSequence: 1,
                status: input.receipts[commandId],
                error:
                  input.receipts[commandId] === "rejected" ? "Not now" : null,
              }),
        ),
      sessionThreads: (id: string) =>
        Effect.succeed(input.sessions?.includes(id) ? [id] : []),
      nativeSubagent: () => Effect.succeed(null),
      dispatch: (command: unknown) =>
        Effect.sync(() => void input.dispatched?.push(command)),
    },
    uploads: {},
  }) as unknown as SessionsDeps;

describe("alreadyDone", () => {
  it("is false without a command id, or for one the engine hasn't seen", () => {
    const deps = fakeDeps({});
    expect(Effect.runSync(alreadyDone(deps, undefined))).toBe(false);
    expect(Effect.runSync(alreadyDone(deps, "new"))).toBe(false);
  });

  it("is true once the engine carried it out, and fails again if it refused", () => {
    const deps = fakeDeps({ receipts: { done: "accepted", no: "rejected" } });
    expect(Effect.runSync(alreadyDone(deps, "done"))).toBe(true);
    const refused = Effect.runSync(Effect.flip(alreadyDone(deps, "no")));
    expect(refused.message).toBe("Not now");
  });
});

describe("repeats of a client's command", () => {
  it("send: a repeat isn't sent to the engine again", () => {
    const dispatched: Array<unknown> = [];
    const deps = fakeDeps({ receipts: { "cmd-1": "accepted" }, dispatched });
    Effect.runSync(
      sendPrompt(deps, {
        commandId: "cmd-1",
        id: SessionId.make("thread-1"),
        prompt: { text: "Again", attachments: [] },
      }),
    );
    expect(dispatched).toEqual([]);
  });

  it("start: a session that exists already is returned, not made again", async () => {
    const id = SessionId.make("chat-1");
    const started = await Effect.runPromise(
      startSession(fakeDeps({ sessions: [id] }), {
        id,
        prompt: { text: "Hello", attachments: [] },
        model: {
          provider: ProviderId.make("claude"),
          model: "claude-opus-5-5",
        },
        // A session that exists needs nothing of the server to be returned.
      }) as unknown as Effect.Effect<SessionId, SessionError>,
    );
    expect(started).toBe(id);
  });
});
