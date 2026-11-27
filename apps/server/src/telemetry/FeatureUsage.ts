// Stub for T3 Code's apps/server/src/telemetry/FeatureUsage.ts.
// Simplcode sends no product analytics, so no request or command counts as
// a feature use. Grow this only as ported code needs more of the upstream
// interface.
export interface FeatureUsage {
  readonly feature: string;
  readonly variant?: string;
}

export function featureUsage(_method: string, _payload: unknown): FeatureUsage | undefined {
  return undefined;
}

export function commandFeatureUsage(_command: unknown): FeatureUsage | undefined {
  return undefined;
}
