// Stub for T3 Code's apps/server/src/preview/Manager.ts.
// Simplcode doesn't port browser previews, so a thread has none to close.
// Grow this only as ported code needs more of the upstream interface.
import type { ThreadId } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export class PreviewManager extends Context.Service<
  PreviewManager,
  {
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
    readonly close: (input: { readonly threadId: ThreadId }) => Effect.Effect<void>;
  }
>()("t3/preview/Manager/PreviewManager") {}

export const layer = Layer.succeed(PreviewManager, { close: () => Effect.void });
