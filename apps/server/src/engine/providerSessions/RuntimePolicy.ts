import {
  ModelSelection,
  AppThread,
  ProviderInstanceId,
  RuntimeMode,
} from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

import { readChatFolders } from "../../chats/readChatFolders.ts";
import * as ProviderInstanceRegistry from "../../provider/ProviderInstanceRegistry.ts";
import * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";

export class RuntimePolicyResolveError extends Schema.TaggedError<RuntimePolicyResolveError>()(
  "RuntimePolicyResolveError",
  {
    providerInstanceId: ProviderInstanceId,
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to resolve runtime policy for provider instance ${this.providerInstanceId}.`;
  }
}

export const RuntimePolicyOverride = Schema.Struct({
  cwd: Schema.optional(Schema.String),
  approvalPolicy: Schema.optional(Schema.Unknown),
  sandboxPolicy: Schema.optional(Schema.Unknown),
  reasoningEffort: Schema.optional(Schema.String),
});
export type RuntimePolicyOverride = typeof RuntimePolicyOverride.Type;

export interface RuntimePolicyShape {
  readonly resolve: (input: {
    readonly thread: AppThread;
    readonly modelSelection: ModelSelection;
  }) => Effect.Effect<ProviderAdapter.ProviderAdapterRuntimePolicy, RuntimePolicyResolveError>;
}

export class RuntimePolicy extends Context.Service<RuntimePolicy, RuntimePolicyShape>()(
  "simplcode/engine/RuntimePolicy",
) {}

function providerRuntimeMode(
  runtimeMode: RuntimeMode,
  supportedRuntimeModes: ReadonlyArray<RuntimeMode> | undefined,
): RuntimeMode {
  return supportedRuntimeModes === undefined ||
    supportedRuntimeModes.length === 0 ||
    supportedRuntimeModes.includes(runtimeMode)
    ? runtimeMode
    : "approval-required";
}

// Simplcode: a thread runs in its own folder; there are no projects. A chat's
// repos, recorded in its chat.json, are the workspace's extra roots, so the
// harness treats them as its own (no folder list: the chat's instructions
// already say where its repos are).
export const layer: Layer.Layer<
  RuntimePolicy,
  never,
  ProviderInstanceRegistry.ProviderInstanceRegistry
> = Layer.effect(
  RuntimePolicy,
  Effect.gen(function* () {
    const providerInstances = yield* ProviderInstanceRegistry.ProviderInstanceRegistry;
    return RuntimePolicy.of({
      resolve: Effect.fn("RuntimePolicy.resolve")(function* (input) {
        const instance = yield* providerInstances.getInstance(input.modelSelection.instanceId);
        const supportedRuntimeModes =
          instance === undefined
            ? undefined
            : (yield* instance.snapshot.getSnapshot).supportedRuntimeModes;
        const extraRoots = input.thread.cwd === null ? [] : readChatFolders(input.thread.cwd);
        return ProviderAdapter.ProviderAdapterRuntimePolicy.make({
          runtimeMode: providerRuntimeMode(input.thread.runtimeMode, supportedRuntimeModes),
          interactionMode: input.thread.interactionMode,
          cwd: input.thread.cwd,
          ...(extraRoots.length === 0 ? {} : { workspace: { folders: [], extraRoots } }),
        });
      }),
    });
  }),
);

export function layerWithOverride(
  override: RuntimePolicyOverride,
): Layer.Layer<RuntimePolicy, never, RuntimePolicy> {
  return Layer.effect(
    RuntimePolicy,
    Effect.gen(function* () {
      const base = yield* RuntimePolicy;
      return {
        resolve: (input) =>
          base.resolve(input).pipe(
            Effect.map((policy) =>
              ProviderAdapter.ProviderAdapterRuntimePolicy.make({
                ...policy,
                ...(override.cwd === undefined ? {} : { cwd: override.cwd }),
                ...(override.approvalPolicy === undefined
                  ? {}
                  : { approvalPolicy: override.approvalPolicy }),
                ...(override.sandboxPolicy === undefined
                  ? {}
                  : { sandboxPolicy: override.sandboxPolicy }),
                ...(override.reasoningEffort === undefined
                  ? {}
                  : { reasoningEffort: override.reasoningEffort }),
              }),
            ),
          ),
      } satisfies RuntimePolicyShape;
    }),
  );
}
