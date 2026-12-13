import { assert, describe, it } from "@effect/vitest";
import {
  EnvironmentId,
  ProviderInstanceId,
  ThreadId,
} from "@mp-lb/simplkode-contracts";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import { makeLocks } from "../../../app/locks/makeLocks.ts";
import { makeLockStore } from "../../../app/locks/makeLockStore.ts";
import { runMigrations } from "../../../persistence/Migrations.ts";
import type { McpInvocationScope } from "../../McpInvocationContext.ts";
import { runLockAction } from "./runLockAction.ts";

const scopeFor = (threadId: string): McpInvocationScope => ({
  environmentId: EnvironmentId.make("env-test"),
  capabilities: new Set(["orchestration"]),
  issuedAt: 0,
  requestNamespace: threadId,
  thread: {
    threadId: ThreadId.make(threadId),
    providerSessionId: threadId,
    providerInstanceId: ProviderInstanceId.make("claudeAgent"),
  },
});

describe("lock tool", () => {
  it.effect(
    "creates, requests, queues and releases, naming who holds the lock",
    () =>
      Effect.gen(function* () {
        yield* runMigrations();
        const locks = makeLocks(yield* makeLockStore, () => Effect.void);
        const deps = {
          locks,
          names: { get: (id: string) => Effect.succeed(`chat ${id}`) },
        };
        const one = scopeFor("one");
        const two = scopeFor("two");

        const unknown = yield* Effect.flip(
          runLockAction(deps, one, { action: "request", name: "staging" }),
        );
        assert.include(unknown.message, `no lock named "staging"`);

        yield* runLockAction(deps, one, {
          action: "create",
          name: "staging",
          description: "Staging",
        });
        const held = yield* runLockAction(deps, one, {
          action: "request",
          name: "staging",
        });
        assert.include(held.outcome, "You hold staging");

        const queued = yield* runLockAction(deps, two, {
          action: "request",
          name: "staging",
        });
        assert.include(queued.outcome, "you're next");
        assert.deepEqual(queued.locks, [
          {
            name: "staging",
            description: "Staging",
            heldBy: "chat one",
            waiting: 1,
            yourPlace: 1,
          },
        ]);

        const released = yield* runLockAction(deps, one, {
          action: "release",
          name: "staging",
        });
        assert.strictEqual(released.outcome, "Released staging.");
        const listed = yield* runLockAction(deps, two, { action: "list" });
        assert.strictEqual(listed.locks[0]?.heldBy, "you");

        const missingDescription = yield* Effect.flip(
          runLockAction(deps, one, { action: "create", name: "other" }),
        );
        assert.strictEqual(missingDescription.code, "invalid_request");
      }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );
});
