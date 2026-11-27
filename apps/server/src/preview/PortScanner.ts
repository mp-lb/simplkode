// Stub for T3 Code's apps/server/src/preview/PortScanner.ts.
// Simplcode doesn't port browser previews, so nothing discovers the local
// servers an agent starts. Agents still get the thread variable, so the
// launch environment matches upstream. Grow this only as ported code needs
// more of the upstream interface.
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type * as Scope from "effect/Scope";

export interface AgentCommandStopWatcher {
  /** The variable the CLI sets on each command it starts, naming that command. */
  readonly variable: string;
  readonly onStop: (command: string) => Effect.Effect<void>;
  /** The signal never reached the command, so it is still running or ended by itself. */
  readonly onStopAbandoned: (command: string) => Effect.Effect<void>;
}

export class PortDiscovery extends Context.Service<
  PortDiscovery,
  {
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
    /** Counts a running agent until the returned function is called. */
    readonly trackAgent: () => () => void;
    readonly watchAgentCommandStops: (
      watcher: AgentCommandStopWatcher,
    ) => Effect.Effect<void, never, Scope.Scope>;
  }
>()("t3/preview/PortScanner/PortDiscovery") {}

/**
 * Agents launch with this set to their thread, and every job they start inherits it, so a
 * server stays attributed after its launching shell exits or the agent settles.
 */
export const AGENT_THREAD_ENV = "T3CODE_THREAD_ID";

export const layer = Layer.succeed(PortDiscovery, {
  trackAgent: () => () => {},
  watchAgentCommandStops: () => Effect.void,
});

export const layerTest = Layer.mock(PortDiscovery)({
  trackAgent: () => () => undefined,
  watchAgentCommandStops: () => Effect.void,
});
