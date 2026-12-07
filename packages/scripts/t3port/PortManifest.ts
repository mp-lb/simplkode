/** How a ported file relates to its T3 Code source. */
export type PortStatus =
  /** Identical to upstream apart from rewritten package names. */
  | "copied"
  /** Started from upstream, then changed for simplkode. */
  | "modified"
  /** Stands in for an upstream file we don't want yet (or ever). */
  | "stub";

export type PortedFile = {
  /** Path in the T3 Code repository. */
  source: string;
  /** The upstream commit the file was taken from. */
  commit: string;
  status: PortStatus;
};

/** `t3-port.json`: the record of everything ported from T3 Code. */
export type PortManifest = {
  upstream: {
    repository: string;
    /** Local clone used as the source; `~` is expanded. */
    checkout: string;
    /** Commit new copies are taken from. */
    commit: string;
  };
  /** Upstream directory → simplkode directory. Paths mirror inside them. */
  mappings: Record<string, string>;
  /**
   * Upstream path prefixes for features simplkode doesn't port. Planning
   * stops at them; ported code that imports them gets a stub instead.
   */
  cuts: string[];
  /**
   * Upstream tests not to port, with why: usually they exercise behaviour a
   * stub removes, such as recognizing GitHub remotes.
   */
  skippedTests?: Record<string, string>;
  /** Keyed by simplkode path. */
  files: Record<string, PortedFile>;
};
