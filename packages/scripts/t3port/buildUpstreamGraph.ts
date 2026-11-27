import { readFileSync } from "node:fs";
import { join } from "node:path";
import { findImportSpecifiers } from "./findImportSpecifiers";
import type { PortStatus } from "./PortManifest";
import { resolveUpstreamImport } from "./resolveUpstreamImport";
import { unrewritePackageNames } from "./rewritePackageNames";

/** A ported file, keyed by its upstream path. */
export type LocalFile = { path: string; status: PortStatus };

export type UpstreamGraph = {
  /** File → the in-scope upstream files it imports. */
  dependencies: Map<string, string[]>;
  /** Cut files that in-scope files import directly: each needs a stub. */
  cutImports: Map<string, string[]>;
  lines: Map<string, number>;
};

/**
 * Walks the upstream import graph from the entry files, stopping at files
 * that match a cut prefix (features we don't want) and skipping tests.
 * Reads the checkout's working tree, which should be at the pinned commit.
 *
 * Ported files override that: a cut file we ported anyway is in scope, a
 * stub is a leaf, and a modified file is walked by its local imports.
 */
export const buildUpstreamGraph = (
  checkout: string,
  entries: string[],
  cuts: string[],
  ported: Map<string, LocalFile> = new Map(),
): UpstreamGraph => {
  const isCut = (path: string) =>
    !ported.has(path) && cuts.some((cut) => path.startsWith(cut));

  const readImports = (file: string, source: string) => {
    const local = ported.get(file);

    if (local?.status === "stub") return [];

    return findImportSpecifiers(
      local?.status === "modified"
        ? unrewritePackageNames(readFileSync(local.path, "utf8"))
        : source,
    );
  };

  const dependencies = new Map<string, string[]>();
  const cutImports = new Map<string, string[]>();
  const lines = new Map<string, number>();
  const queue = [...entries];

  while (queue.length > 0) {
    const file = queue.shift() as string;

    if (dependencies.has(file)) continue;

    const source = readFileSync(join(checkout, file), "utf8");

    const imported = readImports(file, source)
      .map((specifier) => resolveUpstreamImport(checkout, file, specifier))
      .filter((path): path is string => !!path && !path.includes(".test."));

    const unique = [...new Set(imported)];

    lines.set(file, source.split("\n").length);
    dependencies.set(
      file,
      unique.filter((path) => !isCut(path)),
    );

    for (const path of unique) {
      if (isCut(path)) {
        const importers = cutImports.get(path) ?? [];

        cutImports.set(path, [...importers, file]);
      } else queue.push(path);
    }
  }

  return { dependencies, cutImports, lines };
};
