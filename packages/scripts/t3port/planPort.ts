import { join } from "node:path";
import { buildUpstreamGraph } from "./buildUpstreamGraph";
import { layerGraph } from "./layerGraph";
import { manifestFile } from "./manifestFile";
import { mapUpstreamPath } from "./mapUpstreamPath";

/**
 * What porting the entry files involves, leaves first: each layer only
 * depends on layers below it, so it can be copied, compiled and tested once
 * those are in. Cut prefixes (from t3-port.json, plus any passed) mark
 * features to stub instead of port.
 */
export const planPort = (entries: string[], cuts: string[]) => {
  const manifest = manifestFile.read();

  const ported = new Set(
    Object.values(manifest.files).map((file) => file.source),
  );

  const graph = buildUpstreamGraph(
    manifestFile.checkoutPath(manifest),
    entries,
    [...manifest.cuts, ...cuts],
    new Map(
      Object.entries(manifest.files).map(([path, file]) => [
        file.source,
        { path: join(manifestFile.repoRoot, path), status: file.status },
      ]),
    ),
  );

  const describe = (source: string) => ({
    source,
    lines: graph.lines.get(source) ?? 0,
    ported: ported.has(source),
    mapped: mapUpstreamPath(source, manifest.mappings) !== undefined,
  });

  return {
    layers: layerGraph(graph.dependencies).map((files) => files.map(describe)),
    stubs: [...graph.cutImports.entries()]
      .map(([source, importers]) => ({ source, importers: importers.length }))
      .sort((a, b) => b.importers - a.importers),
  };
};
