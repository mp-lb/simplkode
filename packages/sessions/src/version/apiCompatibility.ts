import { API_VERSION } from "./API_VERSION.ts";

/**
 * Whether this client can talk to a server with `serverApiVersion`, and if
 * not, which side needs updating.
 */
export type ApiCompatibility = "compatible" | "updateServer" | "updateClient";

export const apiCompatibility = (serverApiVersion: number): ApiCompatibility =>
  serverApiVersion === API_VERSION
    ? "compatible"
    : serverApiVersion < API_VERSION
      ? "updateServer"
      : "updateClient";
