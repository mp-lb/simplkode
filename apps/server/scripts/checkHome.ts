// Simplcode dev tool (not from T3 Code): starts the server on an existing
// server home and opens every session in it, to check saved data still loads
// after contract changes. Point it at a copy, never the app's live home:
//
//   cp -a ~/.config/"Simplcode Dev"/server /tmp/home-copy
//   pnpm --filter @mp-lb/simplcode-server check-home /tmp/home-copy
import {
  makeSessionsClient,
  sessionsSocketUrl,
} from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { startDevServer } from "./dev/startDevServer.ts";

const { httpBaseUrl, bearerToken } = await startDevServer(
  3796,
  process.argv[2],
);
const program = Effect.gen(function* () {
  const client = yield* makeSessionsClient(
    sessionsSocketUrl({
      httpBaseUrl,
      bearerToken: Effect.succeed(bearerToken),
    }),
  );
  const sessions = yield* client.list().pipe(
    Stream.runHead,
    Effect.map((s) => (s._tag === "Some" ? s.value : [])),
  );
  console.log(`sessions: ${sessions.length}`);
  let failed = 0;
  for (const session of sessions) {
    const result = yield* client
      .watch({ id: session.id })
      .pipe(Stream.runHead, Effect.timeout("20 seconds"), Effect.result);
    if (result._tag === "Failure") {
      failed++;
      console.log(
        `FAIL ${session.id} ${session.title}: ${String(result.failure).slice(0, 300)}`,
      );
    }
  }
  console.log(`opened ${sessions.length - failed}, failed ${failed}`);
  if (failed > 0) process.exitCode = 1;
});
await Effect.runPromise(Effect.scoped(program));
process.exit(process.exitCode ?? 0);
