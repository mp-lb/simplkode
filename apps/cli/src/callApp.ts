import { type AppClient, makeAppClient } from "@mp-lb/simplkode-app";
import { sessionsSocketUrl } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type * as Scope from "effect/Scope";
import { CliError } from "./CliError.ts";
import type { ServerAddress } from "./findServer.ts";
import { signIn } from "./signIn.ts";

/** How long a call may take before the CLI gives up on the server. */
const CALL_TIMEOUT = "20 seconds";

/**
 * Signs in to the server with the CLI's token and runs `call` with a client
 * for the app's calls, closing it after. A server that refuses sign-in or
 * stops answering (within 20 seconds, unless `patient`, for calls that wait
 * on the person) fails as a `CliError`.
 */
export const callApp = async <A, E>(
  server: ServerAddress,
  call: (app: AppClient) => Effect.Effect<A, E, Scope.Scope>,
  options: { readonly patient?: boolean } = {},
): Promise<A> => {
  const bearerToken = await signIn(server);
  return Effect.runPromise(
    Effect.gen(function* () {
      const app = yield* makeAppClient(
        sessionsSocketUrl({
          httpBaseUrl: server.httpBaseUrl,
          bearerToken: Effect.succeed(bearerToken),
          path: "/app",
        }),
      );

      return yield* call(app);
    }).pipe(
      Effect.scoped,
      Effect.timeoutOrElse({
        duration: options.patient ? "1 day" : CALL_TIMEOUT,
        orElse: () =>
          Effect.fail(
            new CliError(
              `simplkode at ${server.httpBaseUrl} stopped answering.`,
            ),
          ),
      }),
    ),
  );
};
