import { assert, describe, it } from "@effect/vitest";
import { NOTES_MAX_LENGTH } from "@mp-lb/simplkode-app";
import {
  EnvironmentId,
  OrchestratorMcpFailure,
  ProviderInstanceId,
  ThreadId,
} from "@mp-lb/simplkode-contracts";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import { McpServer } from "effect/ai";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as AppStores from "../../../app/AppStores.ts";
import * as ServerConfig from "../../../config.ts";
import * as ThreadManagementService from "../../../engine/threads/ThreadManagementService.ts";
import { runMigrations } from "../../../persistence/Migrations.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import type { ChatNames } from "./ChatNames.ts";
import { readSession } from "./readSession.ts";
import { sessionHandlers } from "./sessionHandlers.ts";
import { SessionToolkit } from "./SessionToolkit.ts";
import { UpdateSessionInput } from "./UpdateSessionInput.ts";
import { updateSession } from "./updateSession.ts";

const scope: McpInvocationContext.McpInvocationScope = {
  environmentId: EnvironmentId.make("env-test"),
  capabilities: new Set(["orchestration"]),
  issuedAt: 0,
  requestNamespace: "session-1",
  thread: {
    threadId: ThreadId.make("thread-1"),
    providerSessionId: "session-1",
    providerInstanceId: ProviderInstanceId.make("claudeAgent"),
  },
};

const mockServerConfig = Layer.mock(ServerConfig.ServerConfig)({
  dataDir: "/tmp/simplkode-test",
} as ServerConfig.ServerConfig["Service"]);

const storesLayer = AppStores.layer.pipe(Layer.provide(mockServerConfig));

const fakeNames = () => {
  let name = "untitled";
  const names: ChatNames = {
    get: () => Effect.succeed(name),
    set: (_, next) =>
      Effect.sync(() => {
        name = next;
      }),
  };
  return names;
};

const withStores = <A, E>(
  body: (labels: AppStores.AppStoresShape["labels"]) => Effect.Effect<A, E>,
) =>
  Effect.gen(function* () {
    yield* runMigrations();
    return yield* Effect.gen(function* () {
      const { labels } = yield* AppStores.AppStores;
      return yield* body(labels);
    }).pipe(Effect.provide(storesLayer));
  }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })));

const failureOf = <A>(effect: Effect.Effect<A, OrchestratorMcpFailure>) =>
  Effect.flip(effect);

describe("session MCP tools", () => {
  it.effect(
    "reads a new chat, changes only the fields given and reads them back",
    () =>
      withStores((labels) =>
        Effect.gen(function* () {
          const deps = { labels, names: fakeNames() };
          assert.deepEqual(yield* readSession(deps, scope), {
            name: "untitled",
            notes: "",
            notesMaxLength: NOTES_MAX_LENGTH,
            pinned: false,
            tags: [],
            snoozedUntil: null,
            snoozeNote: "",
          });

          yield* updateSession(deps, scope, {
            name: "ci outage",
            notes: "Fix the flaky CI run",
            tags: ["ci", "bug"],
            pinned: true,
          });
          const updated = yield* updateSession(deps, scope, { tags: ["ci"] });
          assert.strictEqual(updated.name, "ci outage");
          assert.strictEqual(updated.notes, "Fix the flaky CI run");
          assert.deepEqual(updated.tags, ["ci"]);
          assert.isTrue(updated.pinned);
        }),
      ),
  );

  it.effect(
    "snoozes (which unpins), keeps the snooze when only its note changes, and wakes",
    () =>
      withStores((labels) =>
        Effect.gen(function* () {
          const deps = { labels, names: fakeNames() };
          yield* updateSession(deps, scope, { pinned: true });
          const snoozed = yield* updateSession(deps, scope, {
            snoozeUntil: "2030-01-02T09:00:00+10:00",
            snoozeNote: "Check CI",
          });
          assert.strictEqual(snoozed.snoozedUntil, "2030-01-01T23:00:00.000Z");
          assert.isFalse(snoozed.pinned);

          const renoted = yield* updateSession(deps, scope, {
            snoozeNote: "Check CI again",
          });
          assert.strictEqual(renoted.snoozedUntil, "2030-01-01T23:00:00.000Z");
          assert.strictEqual(renoted.snoozeNote, "Check CI again");

          const woken = yield* updateSession(deps, scope, {
            snoozeUntil: null,
          });
          assert.isNull(woken.snoozedUntil);

          const bad = yield* failureOf(
            updateSession(deps, scope, { snoozeUntil: "soon" }),
          );
          assert.strictEqual(bad.code, "invalid_request");
        }),
      ),
  );

  it("refuses notes over the limit and tags with spaces", () => {
    const decode = Schema.decodeUnknownExit(UpdateSessionInput);
    assert.isTrue(
      decode({ notes: "x".repeat(NOTES_MAX_LENGTH + 1) })._tag === "Failure",
    );
    assert.isTrue(decode({ tags: ["two words"] })._tag === "Failure");
    assert.isTrue(decode({ tags: ["fine"] })._tag === "Success");
  });

  it.effect("needs an agent running in a simplkode chat", () =>
    withStores((labels) =>
      Effect.gen(function* () {
        const deps = { labels, names: fakeNames() };
        const noThread = yield* failureOf(
          updateSession(deps, { ...scope, thread: undefined }, { notes: "Hi" }),
        );
        assert.strictEqual(noThread.code, "thread_credential_required");
        const noCapability = yield* failureOf(
          readSession(deps, { ...scope, capabilities: new Set() }),
        );
        assert.strictEqual(noCapability.code, "capability_denied");
      }),
    ),
  );

  it.effect("registers both tools on McpServer with object-root inputs", () =>
    Effect.gen(function* () {
      yield* runMigrations();
      const testAuth = McpServer.middleware<{
        provides: McpInvocationContext.McpInvocationContext;
      }>()((effect) =>
        Effect.provideService(
          effect,
          McpInvocationContext.McpInvocationContext,
          scope,
        ),
      );
      const registration = Layer.effectDiscard(
        McpServer.registerToolkit(SessionToolkit),
      ).pipe(
        Layer.provide(testAuth.layer),
        Layer.provide(McpServer.McpServer.layer),
        Layer.provide(sessionHandlers),
        Layer.provide(storesLayer),
        Layer.provide(
          Layer.mock(ThreadManagementService.ThreadManagementService)({}),
        ),
      );
      const server = yield* McpServer.McpServer.pipe(
        Effect.provide(Layer.merge(McpServer.McpServer.layer, registration)),
      );
      for (const name of ["read_session", "update_session"]) {
        const entry = server.tools.find(
          (candidate) => candidate.tool.name === name,
        );
        assert.isDefined(entry);
        assert.strictEqual(entry.tool.inputSchema.type, "object");
      }
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );
});
