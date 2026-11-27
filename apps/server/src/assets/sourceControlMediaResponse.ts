// Stub for T3 Code's apps/server/src/assets/sourceControlMediaResponse.ts.
// Simplcode doesn't proxy media from source control hosts; every request
// fails, and the asset route answers it as missing. Grow this only as ported
// code needs more of the upstream interface.
import * as Effect from "effect/Effect";
import type { HttpServerResponse } from "effect/http";

export interface SourceControlMediaError {
  readonly reason: { readonly _tag: string };
}

export const sourceControlMediaResponse = (
  _asset: unknown,
  _headers: unknown,
): Effect.Effect<HttpServerResponse.HttpServerResponse, SourceControlMediaError> =>
  Effect.fail({ reason: { _tag: "Unsupported" } });
