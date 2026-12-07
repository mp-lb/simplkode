/**
 * Maps an upstream path into simplkode using the longest matching directory
 * mapping. Returns undefined when the path's area isn't being ported.
 */
export const mapUpstreamPath = (
  upstreamPath: string,
  mappings: Record<string, string>,
): string | undefined => {
  const match = Object.keys(mappings)
    .filter((from) => upstreamPath.startsWith(`${from}/`))
    .sort((a, b) => b.length - a.length)[0];

  if (match === undefined) return undefined;

  return `${mappings[match]}${upstreamPath.slice(match.length)}`;
};
