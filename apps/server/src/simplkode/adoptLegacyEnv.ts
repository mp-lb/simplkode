const legacyName = /^(VITE_)?SIMPLCODE_/;

/**
 * Gives each environment variable named before the rename to simplkode
 * (`SIMPLCODE_*`, `VITE_SIMPLCODE_*`) to its current name (`SIMPLKODE_*`),
 * unless that's set too, so settings people already have keep working.
 */
export const adoptLegacyEnv = (env: NodeJS.ProcessEnv) => {
  for (const [name, value] of Object.entries(env)) {
    if (value === undefined || !legacyName.test(name)) continue;
    const current = name.replace("SIMPLCODE_", "SIMPLKODE_");
    if (env[current] === undefined) env[current] = value;
  }
};
