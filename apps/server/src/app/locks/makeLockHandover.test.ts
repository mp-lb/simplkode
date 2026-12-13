import { assert, describe, it } from "@effect/vitest";
import type { Lock } from "@mp-lb/simplkode-app";
import { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import { ensureNotificationIsQueued } from "../../engine/runs/messageDispatch/ensureNotificationIsQueued.ts";
import type { MessageDispatchCommand } from "../../engine/runs/messageDispatch/types.ts";
import { makeLockHandover } from "./makeLockHandover.ts";

const lock: Lock = {
  name: "staging",
  description: "Staging",
  holder: null,
  queue: [],
  createdAt: "2026-12-13T00:00:00.000Z",
};

describe("makeLockHandover", () => {
  it.effect("sends the new holder a notification the engine accepts", () =>
    Effect.gen(function* () {
      const sent: Array<MessageDispatchCommand> = [];
      const handover = makeLockHandover({
        dispatch: (command) =>
          Effect.sync(() => {
            sent.push(command as MessageDispatchCommand);
            return { sequence: 0 } as never;
          }),
      });
      yield* handover(SessionId.make("thread-1"), lock);
      const [command] = sent;
      assert.isDefined(command);
      assert.strictEqual(command.threadId, "thread-1");
      assert.include(command.text, "`staging`");
      yield* ensureNotificationIsQueued(command, command.dispatchMode);
    }),
  );
});
