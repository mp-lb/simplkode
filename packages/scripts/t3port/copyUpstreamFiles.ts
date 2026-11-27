import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { findImportSpecifiers } from "./findImportSpecifiers";
import { manifestFile } from "./manifestFile";
import { mapUpstreamPath } from "./mapUpstreamPath";
import { readUpstreamFile } from "./readUpstreamFile";
import { resolveUpstreamImport } from "./resolveUpstreamImport";
import { rewritePackageNames } from "./rewritePackageNames";

/**
 * Copies upstream files into their mapped locations and records them. With
 * `withDependencies`, also copies what newly copied files import, stopping
 * at files already ported (so local changes and stubs are never overwritten
 * or walked through) and at the manifest's cuts, which it reports instead.
 */
export const copyUpstreamFiles = (
  paths: string[],
  { withDependencies = false, force = false } = {},
) => {
  const manifest = manifestFile.read();
  const checkout = manifestFile.checkoutPath(manifest);
  const { commit } = manifest.upstream;
  const queue = [...paths];
  const visited = new Set<string>();
  const copied: string[] = [];
  const unmapped = new Set<string>();
  const cut = new Set<string>();

  const isCut = (path: string) =>
    manifest.cuts.some((prefix) => path.startsWith(prefix));

  while (queue.length > 0) {
    const source = queue.shift() as string;
    if (visited.has(source)) continue;
    visited.add(source);

    const isRequested = paths.includes(source);

    if (!isRequested && isCut(source)) {
      cut.add(source);
      continue;
    }

    const target = mapUpstreamPath(source, manifest.mappings);

    if (target === undefined) {
      unmapped.add(source);
      continue;
    }

    const existing = manifest.files[target];

    if (existing && !(force && isRequested)) continue;

    const contents = readUpstreamFile(checkout, commit, source);

    const destination = join(manifestFile.repoRoot, target);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, rewritePackageNames(contents));
    manifest.files[target] = { source, commit, status: "copied" };
    copied.push(target);

    if (withDependencies)
      for (const specifier of findImportSpecifiers(contents)) {
        const resolved = resolveUpstreamImport(checkout, source, specifier);
        if (resolved && !resolved.includes(".test.")) queue.push(resolved);
      }
  }

  manifestFile.write(manifest);
  return {
    copied,
    unmapped: [...unmapped].sort(),
    cut: [...cut].sort(),
  };
};
