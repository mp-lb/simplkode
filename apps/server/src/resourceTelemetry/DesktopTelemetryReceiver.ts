// Stub for T3 Code's apps/server/src/resourceTelemetry/DesktopTelemetryReceiver.ts.
// Simplcode's desktop app doesn't stream host telemetry (power, PATH
// changes) to the server, so the receiver never has a snapshot. Grow this
// only as ported code needs more of the upstream interface.
import type { DesktopHostTelemetrySnapshot } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";

export class DesktopTelemetryReceiver extends Context.Service<
  DesktopTelemetryReceiver,
  {
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
    readonly subscribe: Effect.Effect<
      {
        readonly latest: Option.Option<DesktopHostTelemetrySnapshot>;
        readonly changes: Stream.Stream<DesktopHostTelemetrySnapshot>;
      },
      never,
      Scope.Scope
    >;
    /** Emits when a desktop shell environment changes this process's PATH. */
    readonly pathChanges: Stream.Stream<void>;
    /** Tells a desktop launcher the server is ready; Simplcode's polls instead. */
    readonly announceServerReady: Effect.Effect<void>;
  }
>()("t3/resourceTelemetry/DesktopTelemetryReceiver") {}

export const layer = Layer.succeed(DesktopTelemetryReceiver, {
  subscribe: Effect.succeed({ latest: Option.none(), changes: Stream.empty }),
  pathChanges: Stream.empty,
  announceServerReady: Effect.void,
});
