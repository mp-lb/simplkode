import { readFileSync } from "node:fs";
import { createBaseEslintConfig } from "@mp-lb/fssstack-config/eslint";

// Packages holding code ported from T3 Code keep upstream's structure and style
// so they stay diffable against upstream, and type-aware linting of their type
// graph exhausts memory. t3-port.json names them: its mappings, plus the
// packages ported files were moved into (such as the provider packages).
// simplkode's own files inside them are kept to Prettier and the typecheck
// instead.
const manifest = JSON.parse(
  readFileSync(new URL("./t3-port.json", import.meta.url), "utf8"),
);
// The renderer is simplkode's own apart from the feed's T3-like folder, so
// only that folder is left out there.
const portedFeed = "apps/renderer/src/sessions/feed/t3like";
const portedPackages = [
  ...new Set(
    [...Object.values(manifest.mappings), ...Object.keys(manifest.files)].map(
      (target) =>
        target.startsWith(`${portedFeed}/`) || target === portedFeed
          ? `${portedFeed}/**`
          : `${target.split("/").slice(0, 2).join("/")}/**`,
    ),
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
    // Like vite.config.ts, which the base config already ignores.
    ignores: ["**/vite.*.config.ts"],
  }),
  {
    rules: {
      // noble only exports its modules with the .js path.
      "import/extensions": [
        "error",
        "never",
        {
          pattern: { json: "always" },
          pathGroupOverrides: [{ pattern: "@noble/**", action: "ignore" }],
        },
      ],
    },
  },
];
