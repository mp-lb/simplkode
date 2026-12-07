import type { AccountConfig } from "./AccountConfig.ts";
import type { AccountTokens } from "./AccountTokens.ts";
import { requestTokens } from "./requestTokens.ts";

/** How long before expiry an access token is refreshed. */
const MARGIN_MS = 5 * 60_000;

/** `tokens` if the access token has a while left, or refreshed ones. */
export const freshTokens = async (
  config: AccountConfig,
  tokens: AccountTokens,
): Promise<AccountTokens> =>
  tokens.expiresAt - Date.now() > MARGIN_MS
    ? tokens
    : requestTokens(
        config,
        { grant_type: "refresh_token", refresh_token: tokens.refreshToken },
        tokens.user,
      );
