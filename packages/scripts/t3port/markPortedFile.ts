import { manifestFile } from "./manifestFile";
import type { PortStatus } from "./PortManifest";

/** Records that a simplkode file now differs from upstream, or is a stub. */
export const markPortedFile = (
  target: string,
  status: PortStatus,
  source?: string,
) => {
  const manifest = manifestFile.read();
  const existing = manifest.files[target];
  const upstreamSource = source ?? existing?.source;

  if (upstreamSource === undefined)
    throw new Error(
      `${target} isn't ported; pass the upstream path it replaces.`,
    );

  manifest.files[target] = {
    source: upstreamSource,
    commit: existing?.commit ?? manifest.upstream.commit,
    status,
  };

  manifestFile.write(manifest);
};
