// Stub for T3 Code's apps/server/src/process/externalLauncher.ts.
// Simplcode doesn't port "open in editor" or browser launching yet: no
// editors are offered, and launching fails as unsupported. Grow this only as
// ported code needs more of the upstream interface.
import type { EditorId, FileManagerRevealKind } from "@mp-lb/simplcode-contracts";
import { SimplcodeUnsupportedError } from "@mp-lb/simplcode-shared/simplcodeUnsupported";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export class ExternalLauncher extends Context.Service<
  ExternalLauncher,
  {
    readonly resolveAvailableEditors: () => Effect.Effect<ReadonlyArray<EditorId>>;
    readonly resolveFileManagerRevealKind: () => Effect.Effect<FileManagerRevealKind | undefined>;
    readonly launchBrowser: (target: string) => Effect.Effect<void>;
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
  }
>()("t3/process/externalLauncher") {}

export const layer = Layer.succeed(ExternalLauncher, {
  resolveAvailableEditors: () => Effect.succeed([]),
  resolveFileManagerRevealKind: () => Effect.succeed(undefined),
  launchBrowser: () => Effect.die(new SimplcodeUnsupportedError("launching a browser")),
});
