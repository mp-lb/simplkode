/**
 * Features a server added without an `API_VERSION` bump, by name. A client
 * offers such a feature only on a computer whose descriptor lists it, and
 * greys it out elsewhere.
 */
export const CAPABILITIES: ReadonlyArray<string> = ["readSyncedSettings"];
