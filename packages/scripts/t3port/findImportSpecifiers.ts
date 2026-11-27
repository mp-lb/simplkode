const importPattern =
  /(?:import|export)\s[^'"]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|^import\s+["']([^"']+)["']/gms;

/** Module specifiers a TypeScript file imports or re-exports. */
export const findImportSpecifiers = (source: string): string[] =>
  [...source.matchAll(importPattern)]
    .map((match) => match[1] ?? match[2] ?? match[3])
    .filter((specifier): specifier is string => specifier !== undefined);
