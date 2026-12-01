// T3's OAuth token exchange (packages/contracts/src/auth.ts).
const grantType = "urn:ietf:params:oauth:grant-type:token-exchange";

const bootstrapTokenType =
  "urn:simplcode:params:oauth:token-type:environment-bootstrap";

const accessTokenType = "urn:ietf:params:oauth:token-type:access_token";

/**
 * Trades a sign-in token (the desktop app's one-time bootstrap token, or the
 * browser dev token) for a bearer token the renderer can use.
 */
export const exchangeBootstrapToken = async (
  httpBaseUrl: string,
  token: string,
  clientLabel: string,
) => {
  const response = await fetch(`${httpBaseUrl}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: grantType,
      subject_token: token,
      subject_token_type: bootstrapTokenType,
      requested_token_type: accessTokenType,
      client_label: clientLabel,
    }),
  });

  const body = (await response.json()) as { access_token?: string };

  if (!response.ok || !body.access_token)
    throw new Error(`The local server refused sign-in (${response.status}).`);

  return body.access_token;
};
