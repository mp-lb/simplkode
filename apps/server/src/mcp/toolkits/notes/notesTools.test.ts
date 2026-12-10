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
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as AppStores from "../../../app/AppStores.ts";
import * as ServerConfig from "../../../config.ts";
import { runMigrations } from "../../../persistence/Migrations.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import { notesHandlers } from "./notesHandlers.ts";
import type { NotesResult } from "./NotesResult.ts";
import { NotesToolkit } from "./NotesToolkit.ts";

const defaultScope: McpInvocationContext.McpInvocationScope = {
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

type ToolOutcome =
  | { readonly isFailure: false; readonly result: NotesResult }
  | { readonly isFailure: true; readonly result: OrchestratorMcpFailure };

const isMcpFailure = Schema.is(OrchestratorMcpFailure);

const mockServerConfig = Layer.mock(ServerConfig.ServerConfig)({
  dataDir: "/tmp/simplkode-test",
} as ServerConfig.ServerConfig["Service"]);

const withNotesHarness = <A, E>(
  body: (ctx: {
    readonly stores: AppStores.AppStoresShape;
    readonly call: (
      name: "read_notes" | "write_notes",
      input: Schema.Json,
      scope?: McpInvocationContext.McpInvocationScope,
    ) => Effect.Effect<ToolOutcome, unknown>;
  }) => Effect.Effect<A, E>,
) =>
  Effect.gen(function* () {
    yield* runMigrations();
    const storesLayer = AppStores.layer.pipe(Layer.provide(mockServerConfig));
    const fullLayer = notesHandlers.pipe(Layer.provideMerge(storesLayer));

    return yield* Effect.gen(function* () {
      const stores = yield* AppStores.AppStores;
      const toolkit = yield* NotesToolkit;
      const call = (
        name: "read_notes" | "write_notes",
        input: Schema.Json,
        scope: McpInvocationContext.McpInvocationScope = defaultScope,
      ) =>
        toolkit.handle(name, input as never).pipe(
          Effect.flatMap(Stream.runLast),
          Effect.map(
            Option.getOrThrowWith(() => new Error(`${name} emitted no result`)),
          ),
          Effect.map(
            (raw): ToolOutcome =>
              raw.isFailure
                ? {
                    isFailure: true,
                    result: isMcpFailure(raw.result)
                      ? raw.result
                      : new OrchestratorMcpFailure({
                          code: "invalid_request",
                          message: String(raw.result),
                        }),
                  }
                : { isFailure: false, result: raw.result as NotesResult },
          ),
          Effect.provideService(
            McpInvocationContext.McpInvocationContext,
            scope,
          ),
        );
      return yield* body({ stores, call });
    }).pipe(Effect.provide(fullLayer));
  }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })));

const savedNotes = (stores: AppStores.AppStoresShape) =>
  Effect.map(
    stores.labels.current,
    (labels) => labels.find((label) => label.id === "thread-1")?.notes ?? "",
  );

describe("notes MCP tools", () => {
  it.effect("reads empty notes, writes them and reads them back", () =>
    withNotesHarness(({ stores, call }) =>
      Effect.gen(function* () {
        const empty = yield* call("read_notes", {});
        assert.deepEqual(empty, {
          isFailure: false,
          result: { notes: "", maxLength: NOTES_MAX_LENGTH },
        });

        const written = yield* call("write_notes", {
          notes: "Fix the flaky CI run",
        });
        assert.isFalse(written.isFailure);
        assert.strictEqual(yield* savedNotes(stores), "Fix the flaky CI run");

        const read = yield* call("read_notes", {});
        assert.deepEqual(read, {
          isFailure: false,
          result: {
            notes: "Fix the flaky CI run",
            maxLength: NOTES_MAX_LENGTH,
          },
        });

        const cleared = yield* call("write_notes", { notes: "  " });
        assert.deepEqual(cleared, {
          isFailure: false,
          result: { notes: "", maxLength: NOTES_MAX_LENGTH },
        });
        assert.strictEqual(yield* savedNotes(stores), "");
      }),
    ),
  );

  it.effect("refuses notes over the limit and leaves the old ones", () =>
    withNotesHarness(({ stores, call }) =>
      Effect.gen(function* () {
        yield* call("write_notes", { notes: "Keep me" });
        const tooLong = yield* call("write_notes", {
          notes: "x".repeat(NOTES_MAX_LENGTH + 1),
        });
        assert.isTrue(tooLong.isFailure);
        if (tooLong.isFailure) {
          assert.include(tooLong.result.message, `at most ${NOTES_MAX_LENGTH}`);
        }
        assert.strictEqual(yield* savedNotes(stores), "Keep me");
      }),
    ),
  );

  it.effect("needs an agent running in a simplkode chat", () =>
    withNotesHarness(({ call }) =>
      Effect.gen(function* () {
        const noThread = yield* call(
          "write_notes",
          { notes: "Hi" },
          { ...defaultScope, thread: undefined },
        );
        assert.isTrue(noThread.isFailure);
        if (noThread.isFailure) {
          assert.strictEqual(
            noThread.result.code,
            "thread_credential_required",
          );
        }

        const noCapability = yield* call(
          "read_notes",
          {},
          { ...defaultScope, capabilities: new Set() },
        );
        assert.isTrue(noCapability.isFailure);
        if (noCapability.isFailure) {
          assert.strictEqual(noCapability.result.code, "capability_denied");
        }
      }),
    ),
  );

  it.effect("registers both tools on McpServer with object-root inputs", () =>
    Effect.gen(function* () {
      yield* runMigrations();
      const storesLayer = AppStores.layer.pipe(Layer.provide(mockServerConfig));
      const testAuth = McpServer.middleware<{
        provides: McpInvocationContext.McpInvocationContext;
      }>()((effect) =>
        Effect.provideService(
          effect,
          McpInvocationContext.McpInvocationContext,
          defaultScope,
        ),
      );
      const registration = Layer.effectDiscard(
        McpServer.registerToolkit(NotesToolkit),
      ).pipe(
        Layer.provide(testAuth.layer),
        Layer.provide(McpServer.McpServer.layer),
        Layer.provide(notesHandlers),
        Layer.provide(storesLayer),
      );
      const server = yield* McpServer.McpServer.pipe(
        Effect.provide(Layer.merge(McpServer.McpServer.layer, registration)),
      );

      for (const name of ["read_notes", "write_notes"]) {
        const entry = server.tools.find(
          (candidate) => candidate.tool.name === name,
        );
        assert.isDefined(entry);
        assert.strictEqual(entry.tool.inputSchema.type, "object");
      }
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );
});
