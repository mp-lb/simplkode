import { readFileSync } from "node:fs";
import { join } from "node:path";

/** T3's pnpm catalog: `name: version` lines under `catalog:`. */
const readCatalog = (checkout: string) => {
  const workspace = readFileSync(join(checkout, "pnpm-workspace.yaml"), "utf8");
  const block = /^catalog:\n((?:[ \t]+.*\n|\n)+)/m.exec(workspace)?.[1] ?? "";
  const entries = [...block.matchAll(/^\s+"?([^":\s]+)"?:\s*"?([^"\s#]+)"?/gm)];

  return new Map(entries.map((match) => [match[1]!, match[2]!]));
};

/**
 * The versions an upstream package declares, with `catalog:` references
 * resolved, so ported code installs exactly what T3 uses.
 */
export const readUpstreamVersions = (checkout: string, packageDir: string) => {
  const catalog = readCatalog(checkout);

  const manifest = JSON.parse(
    readFileSync(join(checkout, packageDir, "package.json"), "utf8"),
  ) as Record<string, Record<string, string> | undefined>;

  const declared = {
    ...manifest.devDependencies,
    ...manifest.dependencies,
  };

  return new Map(
    Object.entries(declared).map(([name, spec]) => [
      name,
      spec.startsWith("catalog:") ? (catalog.get(name) ?? spec) : spec,
    ]),
  );
};
