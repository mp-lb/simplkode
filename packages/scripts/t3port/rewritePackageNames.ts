import { unscopedPackages } from "./unscopedPackages";

/** Where a module specifier appears: imports, re-exports, dynamic imports and mocks. */
const specifierPattern =
  /((?:import|export)\s[^'"]*?from\s+|import\(\s*|^import\s+|vi\.(?:mock|doMock|importActual)\(\s*)(["'])([^"']+)\2/gm;

const rewriteSpecifiers = (
  source: string,
  rewrite: (specifier: string) => string,
): string =>
  source.replace(
    specifierPattern,
    (_match, prefix: string, quote: string, specifier: string) =>
      `${prefix}${quote}${rewrite(specifier)}${quote}`,
  );

const unscoped = new RegExp(`^(${unscopedPackages.join("|")})(?=/|$)`);

/**
 * T3 Code's internal packages are published under simplkode's scope here.
 * Only module specifiers change, never strings such as recorded output.
 */
export const rewritePackageNames = (source: string): string =>
  rewriteSpecifiers(source, (specifier) =>
    specifier
      .replace(/^@t3tools\//, "@mp-lb/simplkode-")
      .replace(unscoped, "@mp-lb/simplkode-$1"),
  );

const local = new RegExp(
  `^@mp-lb/simplkode-(?:(${unscopedPackages.join("|")})(?=/|$)|)`,
);

/** Reverses `rewritePackageNames`, so ported files resolve against upstream. */
export const unrewritePackageNames = (source: string): string =>
  rewriteSpecifiers(source, (specifier) =>
    specifier.replace(local, (_match, name?: string) => name ?? "@t3tools/"),
  );
