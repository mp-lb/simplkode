import {
  type AccountConfig,
  type AccountTokens,
  authorizeUrl,
  exchangeCode,
  newPkce,
  newState,
} from "@mp-lb/simplcode-account";
import { shell } from "electron";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

const TIMEOUT_MS = 5 * 60_000;

const page = (message: string) =>
  `<!doctype html><meta charset="utf-8"><title>Simplcode</title><body style="font:16px system-ui;display:grid;place-items:center;height:90vh"><p>${message}</p>`;

/**
 * Signs in to a MAP Lab account in the system browser: listens on a
 * loopback port for the sign-in page to come back with a code (the issuer
 * allows any port on 127.0.0.1), then swaps it for tokens.
 */
export const signInWithBrowser = (
  config: AccountConfig,
): Promise<AccountTokens> =>
  new Promise((resolve, reject) => {
    const { verifier, challenge } = newPkce();
    const state = newState();
    let redirectUri = "";

    const finish = (error: Error | null, tokens?: AccountTokens) => {
      clearTimeout(timer);
      server.close();
      if (error) reject(error);
      else resolve(tokens!);
    };

    const server = createServer((request, response) => {
      const url = new URL(request.url ?? "/", redirectUri);
      if (url.pathname !== "/callback") return response.writeHead(404).end();
      const code = url.searchParams.get("code");
      const ok = code !== null && url.searchParams.get("state") === state;
      response
        .writeHead(ok ? 200 : 400, { "content-type": "text/html" })
        .end(
          page(
            ok
              ? "Signed in. You can close this tab and go back to Simplcode."
              : "Sign-in didn't finish. Try again from Simplcode.",
          ),
        );

      if (!ok) return finish(new Error("Sign-in didn't finish"));
      exchangeCode(config, { code, verifier, redirectUri }).then(
        (tokens) => finish(null, tokens),
        (error: Error) => finish(error),
      );
    });

    const timer = setTimeout(
      () => finish(new Error("Sign-in timed out")),
      TIMEOUT_MS,
    );

    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      redirectUri = `http://127.0.0.1:${port}/callback`;
      void shell.openExternal(
        authorizeUrl(config, { redirectUri, challenge, state }),
      );
    });
  });
