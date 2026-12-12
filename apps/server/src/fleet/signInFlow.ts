import {
  type AccountConfig,
  type AccountTokens,
  authorizeUrl,
  exchangeCode,
  newPkce,
  newState,
} from "@mp-lb/maplab-accounts";
import { createServer } from "node:http";

const page = (message: string) =>
  `<!doctype html><meta charset="utf-8"><title>simplkode</title><body style="font:16px system-ui;margin:4rem;text-align:center">${message}</body>`;

/**
 * Signs in to a MAP Lab account in a browser. The sign-in page comes back
 * to a loopback port here (the issuer accepts any port on
 * `http://127.0.0.1/callback`), which works when the browser runs on this
 * machine. When it runs on another (a headless computer, over SSH), that
 * page fails to load, and the person pastes its address into `finish`
 * instead. Either way the code is swapped for tokens.
 */
export const signInFlow = (input: {
  readonly config: AccountConfig;
  readonly timeoutMs?: number;
}) => {
  const { verifier, challenge } = newPkce();
  const state = newState();
  let redirectUri = "";
  let settled = false;
  let resolveTokens: (tokens: AccountTokens) => void = () => {};
  let rejectTokens: (error: Error) => void = () => {};

  const tokens = new Promise<AccountTokens>((resolve, reject) => {
    resolveTokens = resolve;
    rejectTokens = reject;
  });

  const end = (error: Error | null, result?: AccountTokens) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    server.close();
    if (error || !result)
      rejectTokens(error ?? new Error("Sign-in didn't finish"));
    else resolveTokens(result);
  };

  // The code in an address the sign-in page came back to, if it's this one.
  const codeIn = (address: string) => {
    let url: URL;

    try {
      url = new URL(address.trim(), redirectUri);
    } catch {
      return null;
    }

    return url.pathname === "/callback" &&
      url.searchParams.get("state") === state
      ? url.searchParams.get("code")
      : null;
  };

  const exchange = (code: string) =>
    exchangeCode(input.config, { code, verifier, redirectUri }).then(
      (result) => end(null, result),
      (error: unknown) =>
        end(error instanceof Error ? error : new Error(String(error))),
    );

  const server = createServer((request, response) => {
    const code = codeIn(request.url ?? "/");
    if (new URL(request.url ?? "/", "http://x").pathname !== "/callback")
      return response.writeHead(404).end();
    response
      .writeHead(code ? 200 : 400, { "content-type": "text/html" })
      .end(
        page(
          code
            ? "Signed in. You can close this tab and go back to simplkode."
            : "Sign-in didn't finish. Try again from simplkode.",
        ),
      );
    if (code) void exchange(code);
  });

  const timer = setTimeout(
    () => end(new Error("Sign-in timed out")),
    input.timeoutMs ?? 10 * 60_000,
  );

  const url = new Promise<string>((resolve, reject) => {
    server.once("error", (error) => {
      reject(error);
      end(error);
    });
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      redirectUri = `http://127.0.0.1:${port}/callback`;
      resolve(authorizeUrl(input.config, { redirectUri, challenge, state }));
    });
  });

  return {
    /** The sign-in page to open. */
    url,
    /** Resolves when signed in; rejects when it fails or times out. */
    tokens,
    /**
     * Finishes with the address the sign-in page came back to, pasted by
     * the person; false if it isn't one (wrong address, or another sign-in).
     */
    finish: (address: string) => {
      const code = codeIn(address);
      if (!code || settled) return false;
      void exchange(code);
      return true;
    },
    cancel: () => end(new Error("Sign-in was cancelled")),
  };
};

export type SignInFlow = ReturnType<typeof signInFlow>;
