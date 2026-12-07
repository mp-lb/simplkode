import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import {
  EnvironmentId,
  ProviderInstanceId,
  type ServerCommand,
  ThreadId,
  type TurnItem,
} from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as TestClock from "effect/testing/TestClock";

import * as ServerSecretStore from "../auth/ServerSecretStore.ts";
import * as ProviderAdapterRegistry from "../engine/providerSessions/ProviderAdapterRegistry.ts";
import * as ThreadManagementService from "../engine/threads/ThreadManagementService.ts";
import * as ProviderRegistry from "../provider/ProviderRegistry.ts";
import * as SecretRequests from "../secrets/SecretRequests.ts";
import type { McpInvocationScope } from "./McpInvocationContext.ts";
import * as OrchestratorMcpService from "./OrchestratorMcpService.ts";

const threadId = ThreadId.make("thread-secret");
const providerInstanceId = ProviderInstanceId.make("claude");
const scope: McpInvocationScope = {
  environmentId: EnvironmentId.make("environment-test"),
  capabilities: new Set(["orchestration"]),
  issuedAt: 0,
  requestNamespace: "session-a",
  thread: { threadId, providerSessionId: "session-a", providerInstanceId },
};
const request = {
  label: "Sudo password",
  reason: "Installs the package.",
  clientRequestId: "ask-1",
};

type SecretCard = Extract<TurnItem, { readonly type: "secret_request" }>;

/** The tool server's request_secret over a thread kept in memory and the real SecretRequests. */
const withService = <A, E>(
  body: (input: {
    readonly service: OrchestratorMcpService.OrchestratorMcpService["Service"];
    readonly secretRequests: SecretRequests.SecretRequests["Service"];
    readonly cards: Map<string, SecretCard>;
    readonly dispatched: Array<ServerCommand>;
  }) => Effect.Effect<A, E, FileSystem.FileSystem>,
) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const directory = yield* fs.makeTempDirectoryScoped({
      prefix: "request-secret-test-",
    });
    const stored = new Map<string, Uint8Array>();
    const cards = new Map<string, SecretCard>();
    const dispatched: Array<ServerCommand> = [];
    const run = {
      id: "run-1",
      status: "running",
      rootNodeId: "node-root",
      providerInstanceId,
    };
    const dependencies = Layer.mergeAll(
      NodeCrypto.layer,
      NodeServices.layer,
      Layer.succeed(
        ServerSecretStore.ServerSecretStore,
        ServerSecretStore.ServerSecretStore.of({
          directory,
          get: (name) => Effect.succeed(Option.fromNullishOr(stored.get(name))),
          set: (name, value) => Effect.sync(() => void stored.set(name, value)),
          create: (name, value) =>
            Effect.sync(() => void stored.set(name, value)),
          getOrCreateRandom: (name, bytes) =>
            Effect.sync(() => {
              const value = stored.get(name) ?? new Uint8Array(bytes).fill(7);
              stored.set(name, value);
              return value;
            }),
          remove: (name) => Effect.sync(() => void stored.delete(name)),
        }),
      ),
      Layer.mock(ThreadManagementService.ThreadManagementService)({
        getThreadRecords: () =>
          Effect.sync(
            () =>
              ({
                thread: {},
                runs: [run],
                turnItems: Array.from(cards.values()),
              }) as never,
          ),
        dispatch: (command) =>
          Effect.sync(() => {
            dispatched.push(command);
            if (command.type !== "secret_request.record") return {} as never;
            const existing = cards.get(command.turnItemId);
            if (existing !== undefined && existing.secretStatus !== "pending")
              return {} as never;
            cards.set(command.turnItemId, {
              id: command.turnItemId,
              threadId: command.threadId,
              runId: command.runId,
              nodeId: command.nodeId,
              type: "secret_request",
              label: command.label,
              reason: command.reason,
              ...(command.delivery === undefined
                ? {}
                : { delivery: command.delivery }),
              ...(command.fields === undefined
                ? {}
                : { fields: command.fields }),
              secretStatus: command.secretStatus,
            } as unknown as SecretCard);
            return {} as never;
          }),
      }),
      Layer.mock(ProviderRegistry.ProviderRegistry)({}),
      Layer.mock(ProviderAdapterRegistry.ProviderAdapterRegistry)({}),
    );
    const layerSecretRequests = SecretRequests.layer.pipe(
      Layer.provide(dependencies),
    );
    const layer = OrchestratorMcpService.layer.pipe(
      Layer.provideMerge(layerSecretRequests),
      Layer.provide(dependencies),
    );
    return yield* Effect.gen(function* () {
      const service = yield* OrchestratorMcpService.OrchestratorMcpService;
      const secretRequests = yield* SecretRequests.SecretRequests;
      return yield* body({ service, secretRequests, cards, dispatched });
    }).pipe(Effect.provide(layer));
  }).pipe(Effect.provide(NodeServices.layer));

/** Waits for the call to open its card, and returns the card's id. */
const openedCard = (cards: Map<string, SecretCard>) =>
  Effect.gen(function* () {
    while (cards.size === 0) yield* Effect.yieldNow;
    return Array.from(cards.keys())[0]!;
  });

it.effect(
  "a saved card gives the agent an owner-only file and never records the value",
  () =>
    withService(({ service, secretRequests, cards, dispatched }) =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const call = yield* service
          .requestSecret(scope, request)
          .pipe(Effect.forkChild);
        const turnItemId = yield* openedCard(cards);
        assert.include(cards.get(turnItemId) as object, {
          secretStatus: "pending",
          delivery: "file",
        });
        yield* secretRequests.answer({
          threadId,
          turnItemId: turnItemId as never,
          answer: { type: "save", secret: "hunter2" },
        });
        yield* TestClock.adjust("1 second");
        const result = yield* Fiber.join(call);
        assert.equal(result.status, "saved");
        const file =
          "file" in result ? result.file : assert.fail("expected a file");
        assert.equal(yield* fs.readFileString(file), "hunter2");
        if (process.platform !== "win32") {
          assert.equal((yield* fs.stat(file)).mode & 0o777, 0o600);
        }
        assert.notInclude(JSON.stringify(dispatched), "hunter2");
        assert.notInclude(
          JSON.stringify(Array.from(cards.values())),
          "hunter2",
        );
      }),
    ),
);

it.effect("a declined card tells the agent not to ask again", () =>
  withService(({ service, secretRequests, cards }) =>
    Effect.gen(function* () {
      const call = yield* service
        .requestSecret(scope, request)
        .pipe(Effect.forkChild);
      const turnItemId = yield* openedCard(cards);
      yield* secretRequests.answer({
        threadId,
        turnItemId: turnItemId as never,
        answer: { type: "decline" },
      });
      yield* TestClock.adjust("1 second");
      const result = yield* Fiber.join(call);
      assert.equal(result.status, "declined");
      assert.include("note" in result ? result.note : "", "declined");
    }),
  ),
);

it.effect("an unanswered card times out and closes", () =>
  withService(({ service, cards }) =>
    Effect.gen(function* () {
      const call = yield* service
        .requestSecret(scope, { ...request, timeoutMs: 5_000 })
        .pipe(Effect.forkChild);
      const turnItemId = yield* openedCard(cards);
      yield* TestClock.adjust("6 seconds");
      const result = yield* Fiber.join(call);
      assert.equal(result.status, "timed_out");
      assert.equal(cards.get(turnItemId)?.secretStatus, "cancelled");
    }),
  ),
);

it.effect("a pasted value goes straight to a file, with no card", () =>
  withService(({ service, cards, dispatched }) =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const result = yield* service.requestSecret(scope, {
        ...request,
        value: "4829",
      });
      const file =
        "file" in result ? result.file : assert.fail("expected a file");
      assert.equal(yield* fs.readFileString(file), "4829");
      assert.equal(cards.size, 0);
      assert.deepEqual(dispatched, []);
    }),
  ),
);
