import manifest from "../package.json" with { type: "json" };

/** The CLI's version, from its package. */
export const version: string = manifest.version;
