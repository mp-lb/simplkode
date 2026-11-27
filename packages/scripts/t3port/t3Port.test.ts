import { strict as assert } from "node:assert";
import { test } from "node:test";
import { findImportSpecifiers } from "./findImportSpecifiers";
import { mapUpstreamPath } from "./mapUpstreamPath";
import {
  rewritePackageNames,
  unrewritePackageNames,
} from "./rewritePackageNames";

test("maps upstream paths by the longest matching directory", () => {
  const mappings = {
    "packages/contracts/src": "packages/contracts/src",
    "apps/web/src": "apps/renderer/src",
    "apps/web/src/components/chat": "apps/renderer/src/chat",
  };

  assert.equal(
    mapUpstreamPath("apps/web/src/components/chat/Row.tsx", mappings),
    "apps/renderer/src/chat/Row.tsx",
  );

  assert.equal(
    mapUpstreamPath("apps/web/src/main.tsx", mappings),
    "apps/renderer/src/main.tsx",
  );

  assert.equal(mapUpstreamPath("apps/server/src/bin.ts", mappings), undefined);
});

test("rewrites T3 package names to Simplcode's scope", () => {
  assert.equal(
    rewritePackageNames(
      `import { A } from "@t3tools/contracts";\nimport "@t3tools/shared/x";`,
    ),
    `import { A } from "@mp-lb/simplcode-contracts";\nimport "@mp-lb/simplcode-shared/x";`,
  );

  assert.equal(
    rewritePackageNames(`import { C } from "effect-codex-app-server/client";`),
    `import { C } from "@mp-lb/simplcode-effect-codex-app-server/client";`,
  );

  assert.equal(rewritePackageNames(`import "effect";`), `import "effect";`);
  assert.equal(
    rewritePackageNames(`const name = "effect-codex-app-server";`),
    `const name = "effect-codex-app-server";`,
  );
});

test("reverses the package name rewrite", () => {
  const upstream = `import "@t3tools/shared/x";\nimport "effect-codex-app-server/client";\nimport "effect";`;

  assert.equal(unrewritePackageNames(rewritePackageNames(upstream)), upstream);
});

test("finds imports, re-exports, dynamic and side-effect imports", () => {
  const source = [
    `import { a } from "./a.ts";`,
    `import type {\n  B,\n} from "@t3tools/contracts";`,
    `export * from "./c.ts";`,
    `const d = await import("./d.ts");`,
    `import "./e.css";`,
  ].join("\n");

  assert.deepEqual(findImportSpecifiers(source), [
    "./a.ts",
    "@t3tools/contracts",
    "./c.ts",
    "./d.ts",
    "./e.css",
  ]);
});
