import { existsSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";

import { unscopedPackages } from "./unscopedPackages";

const candidates = (base: string) => {
  const stem = base.replace(/\.(js|ts|tsx)$/, "");
  return [`${stem}.ts`, `${stem}.tsx`, `${stem}/index.ts`, `${stem}/index.tsx`];
};

/**
 * Resolves an import inside the T3 checkout to an upstream-relative path.
 * Handles relative imports, `@t3tools/<package>[/subpath]` and the unscoped
 * workspace packages; anything else
 * (npm packages, node built-ins) returns undefined.
 */
export const resolveUpstreamImport = (
  checkout: string,
  fromFile: string,
  specifier: string,
): string | undefined => {
  let base: string;

  if (specifier.startsWith(".")) {
    base = normalize(join(dirname(fromFile), specifier));
  } else {
    const match =
      /^@t3tools\/([^/]+)(\/.*)?$/.exec(specifier) ??
      /^([^@/][^/]*)(\/.*)?$/.exec(specifier);

    if (!match?.[1]) return undefined;

    if (!specifier.startsWith("@") && !unscopedPackages.includes(match[1])) {
      return undefined;
    }

    base = `packages/${match[1]}/src${match[2] ?? "/index"}`;
  }

  const found = candidates(base).find((path) =>
    existsSync(join(checkout, path)),
  );

  return found === undefined ? undefined : relative(".", found);
};
