// Stub for T3 Code's apps/server/src/assets/NativeAppIconResolver.ts.
// Simplcode doesn't show native app icons: none resolve.
import type { NativeAppIconReference } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export class NativeAppIconResolver extends Context.Service<
  NativeAppIconResolver,
  {
    readonly resolve: (
      app: NativeAppIconReference,
    ) => Effect.Effect<string | null>;
  }
>()("t3/assets/NativeAppIconResolver") {}

export const layer = Layer.succeed(NativeAppIconResolver, {
  resolve: () => Effect.succeed(null),
});
