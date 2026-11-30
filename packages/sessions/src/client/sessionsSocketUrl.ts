import * as Effect from "effect/Effect";

/**
 * The sessions WebSocket URL, signed in with a fresh single-use ticket that
 * the server mints for its bearer token. Runs on every (re)connect. `path`
 * picks another socket the server signs in the same way, such as `/app`.
 */
export const sessionsSocketUrl = (input: {
  readonly httpBaseUrl: string;
  readonly bearerToken: Effect.Effect<string>;
  readonly path?: string;
}): Effect.Effect<string> =>
  Effect.gen(function* () {
    const token = yield* input.bearerToken;

    const body = yield* Effect.promise(async () => {
      const response = await fetch(
        `${input.httpBaseUrl}/api/auth/websocket-ticket/rpc`,
        {
          method: "POST",
          headers: { authorization: `Bearer ${token}` },
        },
      );

      if (!response.ok)
        throw new Error(
          `The server refused a sessions ticket (${response.status}).`,
        );
      return (await response.json()) as { readonly ticket: string };
    });

    const url = new URL(input.path ?? "/sessions", input.httpBaseUrl);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.searchParams.set("wsTicket", body.ticket);
    return url.toString();
  });
