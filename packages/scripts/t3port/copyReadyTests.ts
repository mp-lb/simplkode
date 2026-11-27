import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { copyUpstreamFiles } from "./copyUpstreamFiles";
import { findImportSpecifiers } from "./findImportSpecifiers";
import { manifestFile } from "./manifestFile";
import { mapUpstreamPath } from "./mapUpstreamPath";
import { resolveUpstreamImport } from "./resolveUpstreamImport";

/** Test-only aliases that etc/vitest.t3-port.config.ts provides. */
const providedByConfig = new Set(["vite-plus/test"]);

/**
 * Copies upstream tests for ported files once everything they import is in:
 * upstream files must be ported and npm packages installed. Tests listed in
 * the manifest's `skippedTests` are never copied. Returns the tests still
 * waiting and what each is missing.
 */
export const copyReadyTests = (onlyUnder: ReadonlyArray<string> = []) => {
  const manifest = manifestFile.read();
  const checkout = manifestFile.checkoutPath(manifest);

  const ported = new Set(
    Object.values(manifest.files).map((file) => file.source),
  );

  const ready: string[] = [];
  const waiting: { test: string; missing: string[] }[] = [];

  for (const file of Object.values(manifest.files)) {
    if (file.status !== "copied" || file.source.includes(".test.")) continue;

    const test = file.source.replace(/\.tsx?$/, ".test.ts");
    const target = mapUpstreamPath(test, manifest.mappings);

    if (
      onlyUnder.length > 0 &&
      !onlyUnder.some((prefix) => target?.startsWith(prefix))
    )
      continue;

    if (
      !target ||
      ported.has(test) ||
      test in (manifest.skippedTests ?? {}) ||
      !existsSync(join(checkout, test))
    )
      continue;

    const requireFrom = createRequire(join(manifestFile.repoRoot, target));

    const missing = findImportSpecifiers(
      readFileSync(join(checkout, test), "utf8"),
    ).filter((specifier) => {
      if (providedByConfig.has(specifier) || specifier.startsWith("node:"))
        return false;

      const upstream = resolveUpstreamImport(checkout, test, specifier);

      if (upstream) return !ported.has(upstream);
      if (specifier.startsWith(".")) return true;

      try {
        requireFrom.resolve(specifier);

        return false;
      } catch {
        // ESM-only packages can't always be resolved this way; check the
        // package folder exists instead.
        const name = specifier.startsWith("@")
          ? specifier.split("/").slice(0, 2).join("/")
          : specifier.split("/")[0]!;

        return (
          !existsSync(
            join(manifestFile.repoRoot, target, "../node_modules", name),
          ) && !canFindPackage(requireFrom, name)
        );
      }
    });

    if (missing.length === 0) ready.push(test);
    else waiting.push({ test, missing });
  }

  const { copied } = copyUpstreamFiles(ready);

  return { copied, waiting };
};

const canFindPackage = (requireFrom: NodeJS.Require, name: string) => {
  try {
    requireFrom.resolve(`${name}/package.json`);

    return true;
  } catch {
    return false;
  }
};
