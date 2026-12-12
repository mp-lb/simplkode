// simplkode dev tool (not from T3 Code).
import { type FleetState, makeAppClient } from "@mp-lb/simplkode-app";
import { sessionsSocketUrl } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { startDevServer } from "../dev/startDevServer.ts";
import type { FaultyLink } from "./faultyLink.ts";

/**
 * A computer: a throwaway server (its own home and port) in the fleet,
 * signed in to `account` (a test token the harness's relay accepts) and
 * reaching the relay through `link`. The server restarts in place (same
 * home, port and fleet identity), as after an update or a crash.
 */
export const startComputer = async (input: {
  readonly port: number;
  readonly account: string;
  readonly link: FaultyLink;
}) => {
  const env = {
    SIMPLKODE_RELAY_URL: input.link.url,
    SIMPLKODE_FLEET_TEST_TOKEN: `token-${input.account}`,
  };
  let server = await startDevServer(input.port, undefined, env);

  /** A client of this computer's `/app` at `path`, as its window makes it. */
  const appClient = (path = "/app") =>
    makeAppClient(
      sessionsSocketUrl({
        httpBaseUrl: server.httpBaseUrl,
        bearerToken: Effect.sync(() => server.bearerToken),
        path,
      }),
    );

  // Its fleet identity, as its window sees it.
  const fleet = await Effect.runPromise(
    Effect.gen(function* () {
      const app = yield* appClient();
      return yield* app.fleet().pipe(Stream.runHead);
    }).pipe(Effect.scoped),
  );
  if (fleet._tag === "None") throw new Error("The computer has no fleet state");
  const id = fleet.value.self.id;

  return {
    id,
    server: () => server,
    appClient,
    /** Its fleet state, as its window sees it now. */
    fleet: Effect.gen(function* () {
      const app = yield* appClient();
      const state = yield* app.fleet().pipe(Stream.runHead);
      return state._tag === "Some" ? state.value : null;
    }).pipe(Effect.scoped) as Effect.Effect<FleetState | null>,
    /** Stops the server and starts it again on the same home and port. */
    restartServer: async () => {
      await server.stop();
      server = await startDevServer(input.port, server.home, env);
    },
    stop: () => server.stop(),
  };
};

export type Computer = Awaited<ReturnType<typeof startComputer>>;
