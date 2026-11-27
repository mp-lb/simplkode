import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { manifestFile } from "./manifestFile";
import { mapUpstreamPath } from "./mapUpstreamPath";
import { resolveUpstreamImport } from "./resolveUpstreamImport";
import { unrewritePackageNames } from "./rewritePackageNames";

const importPattern =
  /import\s+(type\s+)?([\s\S]*?)\s+from\s+["']([^"']+)["']/g;

type Usage = { names: Set<string>; called: Set<string> };

/** What `source` uses from the module imported through `clause`. */
const collectUsage = (source: string, clause: string, usage: Usage) => {
  const namespace = /^\*\s+as\s+(\w+)$/.exec(clause.trim());

  if (namespace) {
    const alias = namespace[1]!;

    for (const match of source.matchAll(
      new RegExp(`\\b${alias}\\.(\\w+)(?![\\w"'])(\\s*\\()?`, "g"),
    )) {
      usage.names.add(match[1]!);
      if (match[2]) usage.called.add(match[1]!);
    }

    return;
  }

  const named = /\{([\s\S]*)\}/.exec(clause)?.[1] ?? "";

  for (const part of named.split(",")) {
    const [name, alias] = part
      .replace(/^\s*type\s+/, "")
      .trim()
      .split(/\s+as\s+/);

    if (!name) continue;
    usage.names.add(name);
    if (new RegExp(`\\b${alias ?? name}\\s*\\(`).test(source))
      usage.called.add(name);
  }
};

const placeholder = (upstream: string, name: string, usage: Usage) => {
  const value = /^layer/.test(name)
    ? usage.called.has(name)
      ? "unsupportedLayerFactory"
      : "unsupportedLayer"
    : `unsupported(${JSON.stringify(upstream)}, ${JSON.stringify(name)})`;

  return [
    `export type ${name}<_A = any, _B = any, _C = any, _D = any> = any;`,
    `export const ${name}: any = ${value};`,
  ];
};

const helperImport = `import { unsupported, unsupportedLayer, unsupportedLayerFactory } from "@mp-lb/simplcode-shared/simplcodeUnsupported";`;

/** Names a module exports, read loosely from its source. */
const exportedNames = (source: string) =>
  new Set([
    ...[
      ...source.matchAll(
        /export\s+(?:declare\s+)?(?:const|let|function\*?|class|interface|type|enum|namespace)\s+(\w+)/g,
      ),
    ].map((match) => match[1]!),
    ...[...source.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g)].flatMap(
      (match) =>
        match[1]!
          .split(",")
          .map((part) =>
            part
              .trim()
              .split(/\s+as\s+/)
              .pop()!
              .replace(/^type\s+/, ""),
          )
          .filter(Boolean),
    ),
  ]);

/** Placeholders appended to a hand-written stub for names it lacks. */
const renderAdditions = (upstream: string, usage: Usage) =>
  [
    "// Generated placeholders (`zap t t3port -- stub-cuts`): ported code uses these,",
    "// but Simplcode doesn't support them; they throw when used.",
    "/* eslint-disable */",
    helperImport
      .replace("import {", "import {")
      .replace(
        "import { unsupported, unsupportedLayer, unsupportedLayerFactory }",
        "import { unsupported as unsupportedExport, unsupportedLayer as emptyLayer, unsupportedLayerFactory as emptyLayerFactory }",
      ),
    ...[...usage.names]
      .sort()
      .flatMap((name) => placeholder(upstream, name, usage))
      .map((line) =>
        line
          .replace("= unsupportedLayerFactory;", "= emptyLayerFactory;")
          .replace("= unsupportedLayer;", "= emptyLayer;")
          .replace("= unsupported(", "= unsupportedExport("),
      ),
    "",
  ].join("\n");

const renderStub = (upstream: string, usage: Usage) => {
  const lines = [
    `// Generated stub for T3 Code's ${upstream}.`,
    "// Simplcode doesn't port this feature: layers provide nothing, and anything",
    "// else throws SimplcodeUnsupportedError when used. Regenerate with",
    "// `zap t t3port -- stub-cuts`, or replace it with a hand-written stub.",
    "/* eslint-disable */",
    helperImport,
    "",
  ];

  for (const name of [...usage.names].sort())
    lines.push(...placeholder(upstream, name, usage));

  return `${lines.join("\n")}\n`;
};

/**
 * Generates a stub for every cut module that ported code imports and that
 * has no local file yet, exporting exactly the names ported code uses.
 */
export const stubCuts = () => {
  const manifest = manifestFile.read();
  const checkout = manifestFile.checkoutPath(manifest);

  const isCut = (path: string) =>
    manifest.cuts.some((prefix) => path.startsWith(prefix));

  const localBySource = new Map(
    Object.entries(manifest.files).map(([path, file]) => [
      file.source,
      { path, file },
    ]),
  );

  const usages = new Map<string, Usage>();

  for (const [path, file] of Object.entries(manifest.files)) {
    if (file.status === "stub" || !/\.tsx?$/.test(path)) continue;

    const source = readFileSync(join(manifestFile.repoRoot, path), "utf8");

    for (const match of source.matchAll(importPattern)) {
      const specifier = unrewritePackageNames(`import "${match[3]!}"`).slice(
        8,
        -1,
      );

      const resolved = resolveUpstreamImport(checkout, file.source, specifier);

      const local =
        resolved === undefined ? undefined : localBySource.get(resolved);

      if (!resolved || (local && local.file.status !== "stub")) continue;
      if (!local && !isCut(resolved)) continue;

      const usage = usages.get(resolved) ?? {
        names: new Set<string>(),
        called: new Set<string>(),
      };

      collectUsage(source, match[2]!, usage);
      usages.set(resolved, usage);
    }
  }

  const written: string[] = [];
  const unmapped: string[] = [];

  for (const [upstream, usage] of usages) {
    const target = mapUpstreamPath(upstream, manifest.mappings);

    if (!target) {
      unmapped.push(upstream);
      continue;
    }

    const destination = join(manifestFile.repoRoot, target);

    if (existsSync(destination)) {
      const existing = readFileSync(destination, "utf8");
      const exported = exportedNames(existing);
      const missing = [...usage.names].filter((name) => !exported.has(name));

      if (missing.length === 0) continue;
      writeFileSync(
        destination,
        `${existing.trimEnd()}\n\n${renderAdditions(upstream, {
          names: new Set(missing),
          called: usage.called,
        })}`,
      );

      written.push(`${target} (+${missing.join(", ")})`);
      continue;
    }

    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, renderStub(upstream, usage));
    manifest.files[target] = {
      source: upstream,
      commit: manifest.upstream.commit,
      status: "stub",
    };

    written.push(target);
  }

  manifestFile.write(manifest);

  return { written: written.sort(), unmapped: unmapped.sort() };
};
