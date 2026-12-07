import type { AccountConfig } from "./AccountConfig.ts";
import type { AccountTokens } from "./AccountTokens.ts";
import type { AccountUser } from "./AccountUser.ts";
import { AccountRejectedError } from "./AccountRejectedError.ts";
import { userFromIdToken } from "./userFromIdToken.ts";

/**
 * Calls the issuer's token endpoint with `grant` and returns the tokens.
 * A refresh gives no ID token, so the user is carried over from `user`.
 */
export const requestTokens = async (
  config: AccountConfig,
  grant: Record<string, string>,
  user?: AccountUser,
): Promise<AccountTokens> => {
  const response = await fetch(new URL("/oauth/token", config.issuer), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...grant, client_id: config.clientId }),
  });

  if (response.status === 400 || response.status === 401)
    throw new AccountRejectedError(await response.text());
  if (!response.ok)
    throw new Error(`Couldn't reach MAP Lab accounts (${response.status})`);

  const body = (await response.json()) as {
    access_token: string;
    refresh_token?: string;
    id_token?: string;
    expires_in: number;
  };

  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token ?? grant.refresh_token ?? "",
    expiresAt: Date.now() + body.expires_in * 1000,
    user: body.id_token ? userFromIdToken(body.id_token) : user!,
  };
};
