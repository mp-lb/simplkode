import {
  AuthAccessTokenType,
  AuthEnvironmentBootstrapTokenType,
  AuthTokenExchangeGrantType,
} from "@mp-lb/simplcode-contracts";
import { CliError } from "./CliError.ts";
import type { ServerAddress } from "./findServer.ts";

/** Trades the CLI's token for a bearer token, as the desktop app trades its own. */
export const signIn = async (server: ServerAddress) => {
  const response = await fetch(`${server.httpBaseUrl}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: AuthTokenExchangeGrantType,
      subject_token: server.token,
      subject_token_type: AuthEnvironmentBootstrapTokenType,
      requested_token_type: AuthAccessTokenType,
      client_label: "Simplcode CLI",
    }),
  }).catch(() => {
    throw new CliError(
      `Couldn't reach Simplcode at ${server.httpBaseUrl}. Is the app still running?`,
    );
  });

  const body = (await response.json().catch(() => ({}))) as {
    access_token?: string;
  };

  if (!response.ok || !body.access_token)
    throw new CliError(
      `Simplcode refused the CLI's sign-in (${response.status}). Restart the app and try again.`,
    );
  return body.access_token;
};
