// Stub for T3 Code's apps/server/src/secrets/secretProviderDefinitions.ts.
// Simplcode doesn't port external secret providers (1Password, …), so
// settings can't name one. Grow this only as ported code needs more of the
// upstream interface.
import type * as Schema from "effect/Schema";

export interface SecretProviderDefinition {
  readonly kind: string;
  readonly configSchema: Schema.Top;
}

export const secretProviderDefinitions: {
  readonly definitions: ReadonlyArray<SecretProviderDefinition>;
} = { definitions: [] };
