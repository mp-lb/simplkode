import { API_VERSION } from "./API_VERSION.ts";
import { MIN_API_VERSION } from "./MIN_API_VERSION.ts";

/**
 * Whether this client can talk to a server, and if not, which side needs
 * updating.
 */
export type ApiCompatibility = "compatible" | "updateServer" | "updateClient";

/**
 * Compares the server's range of API versions with this client's: they
 * talk when the ranges overlap.
 */
export const apiCompatibility = (server: {
  readonly apiVersion: number;
  readonly minApiVersion?: number | undefined;
}): ApiCompatibility =>
  server.apiVersion < MIN_API_VERSION
    ? "updateServer"
    : (server.minApiVersion ?? server.apiVersion) > API_VERSION
      ? "updateClient"
      : "compatible";
