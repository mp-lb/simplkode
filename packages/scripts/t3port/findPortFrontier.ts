import { readFileSync } from "node:fs";
import { join } from "node:path";
import { findImportSpecifiers } from "./findImportSpecifiers";
import { manifestFile } from "./manifestFile";
import { mapUpstreamPath } from "./mapUpstreamPath";
import { resolveUpstreamImport } from "./resolveUpstreamImport";

/**
 * Upstream files that ported files import but that aren't ported yet: the
 * next things to copy, stub or cut. Counts how many ported files need each.
 */
export const findPortFrontier = () => {
  const manifest = manifestFile.read();
  const checkout = manifestFile.checkoutPath(manifest);
  const needed = new Map<string, Set<string>>();

  const portedSources = new Set(
    Object.values(manifest.files).map((file) => file.source),
  );

  for (const [target, file] of Object.entries(manifest.files)) {
    const contents = readFileSync(join(manifestFile.repoRoot, target), "utf8");

    const specifiers = findImportSpecifiers(contents).map((specifier) =>
      specifier.replace(/^@mp-lb\/simplcode-/, "@t3tools/"),
    );

    for (const specifier of specifiers) {
      const resolved = resolveUpstreamImport(checkout, file.source, specifier);
      if (!resolved || portedSources.has(resolved)) continue;
      const importers = needed.get(resolved) ?? new Set<string>();
      importers.add(target);
      needed.set(resolved, importers);
    }
  }

  return [...needed.entries()]
    .map(([source, importers]) => ({
      source,
      mappedTo: mapUpstreamPath(source, manifest.mappings) ?? null,
      importers: [...importers].sort(),
    }))
    .sort(
      (a, b) =>
        b.importers.length - a.importers.length ||
        a.source.localeCompare(b.source),
    );
};
