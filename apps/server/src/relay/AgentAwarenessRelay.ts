// Stub for T3 Code's apps/server/src/relay/AgentAwarenessRelay.ts.
// Simplcode has no T3 Connect relay to publish agent activity to, so every
// call does nothing. Grow this only as ported code needs more of the upstream
// interface.
import type { ThreadId } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type * as Scope from "effect/Scope";

export class AgentAwarenessRelay extends Context.Service<
  AgentAwarenessRelay,
  {
    readonly publishThread: (threadId: ThreadId) => Effect.Effect<void>;
    readonly drain: Effect.Effect<void>;
    readonly requestCatchUp: () => Effect.Effect<void>;
    readonly start: () => Effect.Effect<void, never, Scope.Scope>;
  }
>()("t3/relay/AgentAwarenessRelay") {}

export const layer = Layer.succeed(AgentAwarenessRelay, {
  publishThread: () => Effect.void,
  drain: Effect.void,
  requestCatchUp: () => Effect.void,
  start: () => Effect.void,
});
