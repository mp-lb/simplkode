import { readFileSync } from "node:fs";
import { join } from "node:path";
import { findImportSpecifiers } from "./findImportSpecifiers";
import { resolveUpstreamImport } from "./resolveUpstreamImport";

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
 */
export const buildUpstreamGraph = (
  checkout: string,
  entries: string[],
  cuts: string[],
): UpstreamGraph => {
  const isCut = (path: string) => cuts.some((cut) => path.startsWith(cut));
  const dependencies = new Map<string, string[]>();
  const cutImports = new Map<string, string[]>();
  const lines = new Map<string, number>();
  const queue = [...entries];

  while (queue.length > 0) {
    const file = queue.shift() as string;

    if (dependencies.has(file)) continue;

    const source = readFileSync(join(checkout, file), "utf8");

    const imported = findImportSpecifiers(source)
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
