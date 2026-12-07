import type { AccountConfig } from "./AccountConfig.ts";

/** Scopes Simplcode asks for: who you are, and a refresh token to stay signed in. */
const SCOPES = "openid profile email offline_access";

/** The issuer's sign-in page, which comes back to `redirectUri` with a code. */
export const authorizeUrl = (
  config: AccountConfig,
  input: {
    readonly redirectUri: string;
    readonly challenge: string;
    readonly state: string;
  },
): string => {
  const url = new URL("/oauth/authorize", config.issuer);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    response_type: "code",
    scope: SCOPES,
    redirect_uri: input.redirectUri,
    code_challenge: input.challenge,
    code_challenge_method: "S256",
    state: input.state,
  }).toString();

  return url.toString();
};
