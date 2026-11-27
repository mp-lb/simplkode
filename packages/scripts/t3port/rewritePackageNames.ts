import { unscopedPackages } from "./unscopedPackages";

const unscoped = new RegExp(
  `(["'])(${unscopedPackages.join("|")})(?=["'/])`,
  "g",
);

/** T3 Code's internal packages are published under Simplcode's scope here. */
export const rewritePackageNames = (source: string): string =>
  source
    .replace(/(["'])@t3tools\//g, "$1@mp-lb/simplcode-")
    .replace(unscoped, "$1@mp-lb/simplcode-$2");

const local = new RegExp(
  `(["'])@mp-lb/simplcode-(?:(${unscopedPackages.join("|")})|([^/"']+))`,
  "g",
);

/** Reverses `rewritePackageNames`, so ported files resolve against upstream. */
export const unrewritePackageNames = (source: string): string =>
  source.replace(
    local,
    (_match, quote: string, unscoped?: string, scoped?: string) =>
      unscoped ? `${quote}${unscoped}` : `${quote}@t3tools/${scoped}`,
  );
