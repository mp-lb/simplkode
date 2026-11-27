import { existsSync, readFileSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";

import { unscopedPackages } from "./unscopedPackages";

const candidates = (base: string) => {
  const stem = base.replace(/\.(js|ts|tsx)$/, "");
  return [`${stem}.ts`, `${stem}.tsx`, `${stem}/index.ts`, `${stem}/index.tsx`];
};

type ExportTarget =
  | string
  | { types?: string; default?: string; import?: string };

const exportMaps = new Map<string, Record<string, ExportTarget> | undefined>();

/** The package's `exports` map in the checkout, if it has one. */
const readExports = (checkout: string, name: string) => {
  const key = `${checkout}\0${name}`;

  if (!exportMaps.has(key)) {
    const file = join(checkout, "packages", name, "package.json");

    exportMaps.set(
      key,
      existsSync(file)
        ? (
            JSON.parse(readFileSync(file, "utf8")) as {
              exports?: Record<string, ExportTarget>;
            }
          ).exports
        : undefined,
    );
  }

  return exportMaps.get(key);
};

/** Where a package export points, with `*` patterns expanded; package-relative. */
const exportedPath = (
  exports: Record<string, ExportTarget> | undefined,
  subpath: string,
) => {
  if (!exports) return undefined;

  const pick = (target: ExportTarget | undefined) =>
    typeof target === "string"
      ? target
      : (target?.types ?? target?.default ?? target?.import);

  const exact = pick(exports[subpath]);

  if (exact) return exact;

  for (const [pattern, target] of Object.entries(exports)) {
    const star = pattern.indexOf("*");

    if (star === -1) continue;

    const prefix = pattern.slice(0, star);
    const suffix = pattern.slice(star + 1);

    if (subpath.startsWith(prefix) && subpath.endsWith(suffix)) {
      const value = pick(target);

      const middle = subpath.slice(
        prefix.length,
        subpath.length - suffix.length,
      );

      if (value) return value.replace("*", middle);
    }
  }

  return undefined;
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
  } else if (specifier.startsWith("~/") && fromFile.startsWith("apps/web/")) {
    // apps/web's tsconfig maps `~/*` to `./src/*`.
    base = join("apps/web/src", specifier.slice(2));
  } else {
    const match =
      /^@t3tools\/([^/]+)(\/.*)?$/.exec(specifier) ??
      /^([^@/][^/]*)(\/.*)?$/.exec(specifier);

    if (!match?.[1]) return undefined;

    if (!specifier.startsWith("@") && !unscopedPackages.includes(match[1])) {
      return undefined;
    }

    const exported = exportedPath(
      readExports(checkout, match[1]),
      `.${match[2] ?? ""}`,
    );

    base = exported
      ? normalize(join("packages", match[1], exported))
      : `packages/${match[1]}/src${match[2] ?? "/index"}`;
  }

  const found = candidates(base).find((path) =>
    existsSync(join(checkout, path)),
  );

  return found === undefined ? undefined : relative(".", found);
};
