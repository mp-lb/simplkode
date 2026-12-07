import type { AccountConfig } from "@mp-lb/simplkode-account";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { TokenVerifier } from "./TokenVerifier.ts";

/**
 * Verifies access tokens simplkode's client got from the MAP Lab issuer:
 * signed by the issuer (its published keys), unexpired, and issued to
 * simplkode rather than another app on the same accounts.
 */
export const accountTokenVerifier = (config: AccountConfig): TokenVerifier => {
  const keys = createRemoteJWKSet(
    new URL("/.well-known/jwks.json", config.issuer),
  );

  return async (token) => {
    try {
      const { payload } = await jwtVerify(token, keys, {
        issuer: config.issuer,
      });

      return payload.client_id === config.clientId &&
        typeof payload.sub === "string"
        ? payload.sub
        : null;
    } catch {
      return null;
    }
  };
};
