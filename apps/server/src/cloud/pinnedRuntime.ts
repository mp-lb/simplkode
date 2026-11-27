// Stub for T3 Code's apps/server/src/cloud/pinnedRuntime.ts.
// Simplcode ships inside its desktop app, never as T3's pinned `t3` CLI
// runtime, so there is no launcher to find. Grow this only as ported code
// needs more of the upstream interface.
import * as Effect from "effect/Effect";

/** The launcher this process was started through; none outside T3's CLI. */
export const resolveLauncherPath: Effect.Effect<string | undefined> =
  Effect.succeed(undefined);

export const findPosixLauncher = (_input: {
  readonly launchedAs: string;
  readonly versionsDir: string;
}): Effect.Effect<string | undefined> => Effect.succeed(undefined);

export const readPosixLauncherTarget = (
  _launcher: string,
): Effect.Effect<string | undefined> => Effect.succeed(undefined);
