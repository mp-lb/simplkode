// Stub for T3 Code's packages/source-control-definitions/src/registry.ts.
// Simplcode registers no source control hosts: the registry is empty and
// GitCafe URLs are left as written. Grow this only as ported code needs more
// of the upstream interface.
import { makeSourceControlDefinitionRegistry } from "@mp-lb/simplcode-source-control-core/shared/definition";

export const builtInSourceControlDefinitions = makeSourceControlDefinitionRegistry([]);

export const canonicalizeGitCafePullRequestUrl = (value: string): string => value;
