// Stub for T3 Code's apps/server/src/sourceControl/sourceControlHostSecrets.ts.
// Simplcode doesn't port source control hosts, so none have secret fields.
// The generic secret-field helpers below are copied unchanged, since
// provider settings use them too. Grow this only as ported code needs more
// of the upstream interface.
import { isSecretReference } from "@mp-lb/simplcode-contracts";

export const SOURCE_CONTROL_HOST_SECRET_FIELDS: ReadonlyMap<
  string,
  ReadonlyArray<string>
> = new Map();

export interface SourceControlHostSecretSlot {
  readonly kind: string;
  readonly field: string;
  readonly serverHost: string | null;
}

/** The secret store entry for one slot; names stay stable across releases. */
export function sourceControlHostSecretName(slot: SourceControlHostSecretSlot): string {
  const encode = (value: string) => Buffer.from(value, "utf8").toString("base64url");
  return slot.serverHost === null
    ? `source-control-${encode(slot.kind)}-${encode(slot.field)}`
    : `source-control-${encode(slot.kind)}-${encode(slot.field)}-${encode(slot.serverHost.trim().toLowerCase())}`;
}

export function readSecretFieldValues(
  value: unknown,
): ReadonlyArray<readonly [serverHost: string | null, value: string]> {
  if (typeof value === "string") return [[null, value]];
  if (isSecretReference(value)) return [];
  if (value === null || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([serverHost, entry]) =>
    typeof entry === "string" ? [[serverHost.trim().toLowerCase(), entry] as const] : [],
  );
}

export function writeSecretFieldValues(
  original: unknown,
  values: ReadonlyArray<readonly [serverHost: string | null, value: string]>,
): unknown {
  if (typeof original === "string") return values[0]?.[1] ?? "";
  if (isSecretReference(original)) return original;
  const sources =
    original !== null && typeof original === "object" && !Array.isArray(original)
      ? Object.entries(original).flatMap(([serverHost, entry]) =>
          isSecretReference(entry) ? [[serverHost.trim().toLowerCase(), entry] as const] : [],
        )
      : [];
  return Object.fromEntries([
    ...sources,
    ...values.map(([serverHost, value]) => [serverHost ?? "", value] as const),
  ]);
}

// Generated placeholders (`zap t t3port -- stub-cuts`): ported code uses these,
// but Simplcode doesn't support them; they throw when used.
/* eslint-disable */
import { unsupported as unsupportedExport, unsupportedLayer as emptyLayer, unsupportedLayerFactory as emptyLayerFactory } from "@mp-lb/simplcode-shared/simplcodeUnsupported";
export type invalidateSettingsSecrets<_A = any, _B = any, _C = any, _D = any> = any;
export const invalidateSettingsSecrets: any = unsupportedExport("apps/server/src/sourceControl/sourceControlHostSecrets.ts", "invalidateSettingsSecrets");
