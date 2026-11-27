// Stub for T3 Code's packages/source-control-core/src/server/SourceControlRateLimit.ts.
// Simplcode makes no source control host requests to rate-limit; only the
// interactive flag callers set is kept. Grow this only as ported code needs
// more of the upstream interface.
import * as Context from "effect/Context";

/** Interactive requests may use reserved quota and bypass pauses caused by background reads. */
export const Interactive = Context.Reference<boolean>(
  "@t3tools/source-control-core/server/SourceControlRateLimit/Interactive",
  { defaultValue: () => false },
);
