import { readFileSync } from "node:fs";
import { builtinModules } from "node:module";
import { join } from "node:path";
import { findImportSpecifiers } from "./findImportSpecifiers";
import { manifestFile } from "./manifestFile";
import { readUpstreamVersions } from "./readUpstreamVersions";

const builtins = new Set(builtinModules);

const packageName = (specifier: string) => {
  const parts = specifier.split("/");

  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!;
};

/** The upstream package (`apps/x` or `packages/x`) a source path belongs to. */
const upstreamPackage = (source: string) =>
  source.split("/").slice(0, 2).join("/");

/**
 * External npm packages that ported files import, grouped by the upstream
 * package they came from, with the version T3 declares for each.
 */
export const findPortedDependencies = () => {
  const manifest = manifestFile.read();
  const checkout = manifestFile.checkoutPath(manifest);
  const byPackage = new Map<string, Set<string>>();

  for (const [target, file] of Object.entries(manifest.files)) {
    const contents = readFileSync(join(manifestFile.repoRoot, target), "utf8");

    const names = findImportSpecifiers(contents)
      .filter(
        (specifier) =>
          !specifier.startsWith(".") &&
          !specifier.startsWith("node:") &&
          !specifier.startsWith("@mp-lb/simplkode-"),
      )
      .map(packageName)
      .filter((name) => !builtins.has(name));

    const key = upstreamPackage(file.source);
    const set = byPackage.get(key) ?? new Set<string>();

    for (const name of names) set.add(name);
    byPackage.set(key, set);
  }

  return [...byPackage.entries()].map(([upstream, names]) => {
    const versions = readUpstreamVersions(checkout, upstream);

    return {
      upstream,
      dependencies: [...names].sort().map((name) => ({
        name,
        version: versions.get(name) ?? null,
      })),
    };
  });
};
