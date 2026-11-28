// Simplcode dev tool (not from T3 Code): starts the server the way the desktop
// app does, signs in with a bootstrap token, and runs one real session through
// the sessions interface, printing the transcript as it streams.
//
//   pnpm --filter @mp-lb/simplcode-server smoke [message] [provider] [model]
import {
  makeSessionsClient,
  sessionsSocketUrl,
} from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";

import { followSession } from "./dev/followSession.ts";
import { isFinished } from "./dev/isFinished.ts";
import { readyModel } from "./dev/readyModel.ts";
import { startDevServer } from "./dev/startDevServer.ts";

const message = process.argv[2] ?? "Reply with exactly: hello from simplcode";
const providerId = process.argv[3] ?? "claude";
const modelId = process.argv[4];
const { httpBaseUrl, bearerToken } = await startDevServer();

const program = Effect.gen(function* () {
  const client = yield* makeSessionsClient(
    sessionsSocketUrl({
      httpBaseUrl,
      bearerToken: Effect.succeed(bearerToken),
    }),
  );
  const model = yield* readyModel(client, providerId, modelId);
  const id = yield* client.start({
    prompt: { text: message, attachments: [] },
    model,
  });
  console.log(`session ${id}`);
  yield* followSession(client, id, isFinished);
  console.log("done");
});

await Effect.runPromise(Effect.scoped(program));
process.exit(0);
