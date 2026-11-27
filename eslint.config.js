import { readFileSync } from "node:fs";
import { createBaseEslintConfig } from "@mp-lb/fssstack-config/eslint";

// Packages ported from T3 Code keep upstream's structure and style so they
// stay diffable against upstream, and type-aware linting of their type graph
// exhausts memory; t3-port.json's mappings name them. Simplcode's own files
// inside them are kept to Prettier and the typecheck instead.
const portedPackages = [
  ...new Set(
    Object.values(
      JSON.parse(
        readFileSync(new URL("./t3-port.json", import.meta.url), "utf8"),
      ).mappings,
    ).map((target) => `${target.split("/").slice(0, 2).join("/")}/**`),
  ),
];

export default [
  { ignores: portedPackages },
  ...createBaseEslintConfig({
    project: [
      "./apps/**/tsconfig.json",
      "./apps/**/tsconfig.app.json",
      "./packages/**/tsconfig.json",
    ],
    tsconfigRootDir: import.meta.dirname,
  }),
];
