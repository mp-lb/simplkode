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
