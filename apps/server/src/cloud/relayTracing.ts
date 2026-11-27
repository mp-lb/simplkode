// Stub for T3 Code's apps/server/src/cloud/relayTracing.ts.
// Simplcode has no T3 Connect relay, so relay tracing is never allowed and
// there's no broker to provide. Grow this only as ported code needs more of
// the upstream interface.
import * as Layer from "effect/Layer";

export const allowedFor = (
  _env: Readonly<Record<string, string | undefined>>,
  _policy: unknown,
): boolean => false;

export const layerServerRelayBroker = Layer.empty;
