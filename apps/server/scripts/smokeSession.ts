// Simplcode dev tool (not from T3 Code): starts the server the way the desktop
// app does, signs in with a bootstrap token, and runs one real session through
// the sessions interface, printing the transcript as it streams.
//
//   node apps/server/scripts/smokeSession.ts [message] [provider] [model]
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  AuthAccessTokenType,
  AuthEnvironmentBootstrapTokenType,
  AuthTokenExchangeGrantType,
} from "@mp-lb/simplcode-contracts";
import {
  applyTranscriptEvent,
  makeSessionsClient,
  ProviderId,
  sessionsSocketUrl,
  type Transcript,
} from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

const message = process.argv[2] ?? "Reply with exactly: hello from simplcode";
const providerId = process.argv[3] ?? "claude";
const modelId = process.argv[4];
const port = 3795;
const httpBaseUrl = `http://127.0.0.1:${port}`;
const token = randomBytes(32).toString("hex");
const home = mkdtempSync(join(tmpdir(), "simplcode-smoke-"));

const server = spawn(
  process.execPath,
  [
    join(import.meta.dirname, "../src/simplcode/main.ts"),
    "--bootstrap-fd",
    "3",
  ],
  {
    stdio: [
      "ignore",
      process.env.SMOKE_SERVER_LOGS ? "inherit" : "ignore",
      "inherit",
      "pipe",
    ],
  },
);
(server.stdio[3] as NodeJS.WritableStream).end(
  `${JSON.stringify({
    mode: "desktop",
    noBrowser: true,
    port,
    host: "127.0.0.1",
    t3Home: home,
    desktopBootstrapToken: token,
    shellEnvironmentPrepared: true,
    tailscaleServeEnabled: false,
    tailscaleServePort: 443,
  })}\n`,
);
const stop = () => server.kill("SIGTERM");
process.on("exit", stop);

const waitForServer = async () => {
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      if ((await fetch(`${httpBaseUrl}/.well-known/t3/environment`)).ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Server never became ready");
};

const signIn = async () => {
  const response = await fetch(`${httpBaseUrl}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: AuthTokenExchangeGrantType,
      subject_token: token,
      subject_token_type: AuthEnvironmentBootstrapTokenType,
      requested_token_type: AuthAccessTokenType,
    }),
  });
  const accessToken = ((await response.json()) as { access_token?: string })
    .access_token;
  if (!accessToken) throw new Error(`Sign-in failed: ${response.status}`);
  return accessToken;
};

await waitForServer();
const bearerToken = await signIn();

const program = Effect.gen(function* () {
  const client = yield* makeSessionsClient(
    sessionsSocketUrl({
      httpBaseUrl,
      bearerToken: Effect.succeed(bearerToken),
    }),
  );
  // Providers report "not checked yet" first; wait until this one is ready.
  const provider = yield* client.providers().pipe(
    Stream.map((providers) =>
      providers.find((candidate) => candidate.id === providerId),
    ),
    Stream.tap((candidate) =>
      Effect.sync(() =>
        console.log(
          `${providerId}: ${candidate?.status ?? "missing"} ${candidate?.message ?? ""}`,
        ),
      ),
    ),
    Stream.filter((candidate) => candidate?.status === "ready"),
    Stream.runHead,
    Effect.timeout("150 seconds"),
    Effect.map((found) => (found._tag === "Some" ? found.value : undefined)),
  );
  if (!provider)
    return yield* Effect.die(new Error(`Provider ${providerId} isn't ready.`));
  const model =
    modelId ??
    provider.models.find((candidate) => candidate.isDefault)?.id ??
    provider.models[0]!.id;
  console.log(`provider ${provider.id}, model ${model}`);

  const id = yield* client.start({
    prompt: { text: message, attachments: [] },
    model: { provider: ProviderId.make(provider.id), model },
  });
  console.log(`session ${id}`);

  let transcript: Transcript | null = null;
  yield* client.watch({ id }).pipe(
    Stream.tap((event) =>
      Effect.sync(() => {
        transcript = applyTranscriptEvent(transcript, event);
        if (event.type === "entry")
          console.log(
            `[${event.entry.type}]`,
            JSON.stringify(event.entry).slice(0, 300),
          );
        if (event.type === "session")
          console.log(`[status] ${event.session.status}`);
      }),
    ),
    Stream.takeUntil(
      () =>
        transcript !== null &&
        transcript.session.status === "idle" &&
        transcript.entries.some(
          (entry) => entry.type === "assistant" && !entry.streaming,
        ),
    ),
    Stream.runDrain,
    Effect.timeout("180 seconds"),
  );
  console.log("done");
});

await Effect.runPromise(Effect.scoped(program));
process.exit(0);
