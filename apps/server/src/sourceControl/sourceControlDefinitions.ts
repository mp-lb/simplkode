// Stub for T3 Code's apps/server/src/sourceControl/sourceControlDefinitions.ts.
// Simplcode doesn't port source control hosts (GitHub, GitLab, …), so the
// registry is empty: no remote or URL is recognized as a host's, and no
// command closes a change request. Grow this only as ported code needs more
// of the upstream interface.
import { makeSourceControlDefinitionRegistry } from "@mp-lb/simplcode-source-control-core/shared/definition";

export const sourceControlDefinitions = makeSourceControlDefinitionRegistry([]);

/** A host CLI command that merges or closes a change request, such as `gh pr merge`. */
export const isChangeRequestCloseCommand = (_command: string) => false;

export function changeRequestsClosedBy(_command: string): ReadonlySet<number> | "any" {
  return new Set();
}

// Generated placeholders (`zap t t3port -- stub-cuts`): ported code uses these,
// but Simplcode doesn't support them; they throw when used.
/* eslint-disable */
import { unsupported as unsupportedExport, unsupportedLayer as emptyLayer, unsupportedLayerFactory as emptyLayerFactory } from "@mp-lb/simplcode-shared/simplcodeUnsupported";
export type BUILT_IN_SOURCE_CONTROL_DRIVER_LIST<_A = any, _B = any, _C = any, _D = any> = any;
export const BUILT_IN_SOURCE_CONTROL_DRIVER_LIST: any = unsupportedExport("apps/server/src/sourceControl/sourceControlDefinitions.ts", "BUILT_IN_SOURCE_CONTROL_DRIVER_LIST");
