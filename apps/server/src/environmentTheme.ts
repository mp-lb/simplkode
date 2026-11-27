// Stub for T3 Code's apps/server/src/environmentTheme.ts.
// Simplcode doesn't port environment themes: there are none, and nothing
// changes. Grow this only as ported code needs more of the upstream
// interface.
import type { EnvironmentTheme } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";

export class EnvironmentThemeService extends Context.Service<
  EnvironmentThemeService,
  {
    readonly current: Effect.Effect<ReadonlyArray<EnvironmentTheme>>;
    readonly streamChanges: Stream.Stream<ReadonlyArray<EnvironmentTheme>>;
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
  }
>()("t3/environmentTheme/EnvironmentThemeService") {}

export const layer = Layer.succeed(EnvironmentThemeService, {
  current: Effect.succeed([]),
  streamChanges: Stream.never,
});

/** Themes have no backgrounds in Simplcode. */
export function findThemeBackground(
  _themesDir: string,
  _themeId: string,
  _entries?: ReadonlySet<string>,
): { readonly path: string; readonly revision: string } | null {
  return null;
}
