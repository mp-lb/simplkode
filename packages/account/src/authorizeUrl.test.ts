import { describe, expect, it } from "vitest";
import { authorizeUrl } from "./authorizeUrl.ts";

describe("authorizeUrl", () => {
  it("asks for a code with PKCE and a refresh token", () => {
    const url = new URL(
      authorizeUrl(
        { issuer: "https://accounts.test", clientId: "client" },
        {
          redirectUri: "http://127.0.0.1:5000/callback",
          challenge: "c",
          state: "s",
        },
      ),
    );

    expect(url.origin + url.pathname).toBe(
      "https://accounts.test/oauth/authorize",
    );

    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: "client",
      response_type: "code",
      redirect_uri: "http://127.0.0.1:5000/callback",
      code_challenge: "c",
      code_challenge_method: "S256",
      state: "s",
      scope: "openid profile email offline_access",
    });
  });
});
