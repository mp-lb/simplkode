import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import { assert, it } from "@effect/vitest";
import { EnvironmentId, ProviderInstanceId, ThreadId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as ProviderAdapterRegistry from "../engine/providerSessions/ProviderAdapterRegistry.ts";
import * as ThreadManagementService from "../engine/threads/ThreadManagementService.ts";
import * as ProviderRegistry from "../provider/ProviderRegistry.ts";
import * as SecretRequests from "../secrets/SecretRequests.ts";
import type { McpInvocationScope } from "./McpInvocationContext.ts";
import * as OrchestratorMcpService from "./OrchestratorMcpService.ts";

const threadId = ThreadId.make("caller");
const providerInstanceId = ProviderInstanceId.make("claude");
const scope: McpInvocationScope = {
  environmentId: EnvironmentId.make("test"),
  capabilities: new Set(["orchestration", "background_wait"]),
  issuedAt: 0,
  requestNamespace: "test",
  thread: { threadId, providerSessionId: "test", providerInstanceId },
};

const layer = OrchestratorMcpService.layer.pipe(
  Layer.provide(NodeCrypto.layer),
  Layer.provide(Layer.mock(SecretRequests.SecretRequests)({})),
  Layer.provide(Layer.mock(ProviderRegistry.ProviderRegistry)({})),
  Layer.provide(Layer.mock(ProviderAdapterRegistry.ProviderAdapterRegistry)({})),
  Layer.provide(
    Layer.mock(ThreadManagementService.ThreadManagementService)({
      awaitBackgroundTasks: (thread, instance, input) => {
        assert.strictEqual(thread, threadId);
        assert.strictEqual(instance, providerInstanceId);
        return Effect.succeed({
          matched: input.taskIds.filter((id) => id === "live"),
          unmatched: input.taskIds.filter((id) => id !== "live"),
        });
      },
    }),
  ),
);

it.effect("only supported callers can mark their own live tasks", () =>
  Effect.gen(function* () {
    const service = yield* OrchestratorMcpService.OrchestratorMcpService;
    const input = { taskIds: ["live", "gone"] };
    const denied = yield* Effect.flip(
      service.backgroundWait({ ...scope, capabilities: new Set(["orchestration"]) }, input),
    );
    assert.strictEqual(denied.code, "capability_denied");
    assert.deepEqual(yield* service.backgroundWait(scope, input), {
      matched: ["live"],
      unmatched: ["gone"],
    });
    const stale = { taskIds: ["gone"] };
    const failure = yield* Effect.flip(service.backgroundWait(scope, stale));
    assert.strictEqual(failure.code, "invalid_request");
    assert.deepEqual(yield* service.backgroundWait(scope, { ...stale, waiting: false }), {
      matched: [],
      unmatched: ["gone"],
    });
  }).pipe(Effect.provide(layer)),
);
