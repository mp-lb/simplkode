import type { AccountConfig } from "./AccountConfig.ts";
import { requestTokens } from "./requestTokens.ts";

/** Finishes signing in: swaps the code the sign-in page returned for tokens. */
export const exchangeCode = (
  config: AccountConfig,
  input: {
    readonly code: string;
    readonly verifier: string;
    readonly redirectUri: string;
  },
) =>
  requestTokens(config, {
    grant_type: "authorization_code",
    code: input.code,
    code_verifier: input.verifier,
    redirect_uri: input.redirectUri,
  });
