import { readFileSync } from "node:fs";
import { createBaseEslintConfig } from "@mp-lb/fssstack-config/eslint";

// Code ported from T3 Code keeps upstream's structure and style so it stays
// diffable against upstream; t3-port.json lists those files.
const portedFiles = Object.keys(
  JSON.parse(readFileSync(new URL("./t3-port.json", import.meta.url), "utf8"))
    .files,
);

export default [
  { ignores: portedFiles },
  ...createBaseEslintConfig({
    project: [
      "./apps/**/tsconfig.json",
      "./apps/**/tsconfig.app.json",
      "./packages/**/tsconfig.json",
    ],
    tsconfigRootDir: import.meta.dirname,
  }),
];
