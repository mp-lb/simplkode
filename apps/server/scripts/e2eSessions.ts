// Simplcode dev tool (not from T3 Code): runs real sessions through the
// sessions interface covering an image attachment, an approval, a question,
// stopping and a subagent, and exits non-zero if any of them misbehaves.
//
//   pnpm --filter @mp-lb/simplcode-server e2e [provider] [model]
import {
  makeSessionsClient,
  sessionsSocketUrl,
  type ModelChoice,
  type SessionsClient,
  type Transcript,
} from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import { followSession } from "./dev/followSession.ts";
import { greenPng } from "./dev/greenPng.ts";
import { isFinished } from "./dev/isFinished.ts";
import { readyModel } from "./dev/readyModel.ts";
import { startDevServer } from "./dev/startDevServer.ts";

const providerId = process.argv[2] ?? "claude";
const modelId = process.argv[3];
const { httpBaseUrl, bearerToken } = await startDevServer();

const replies = (transcript: Transcript) =>
  transcript.entries
    .flatMap((entry) => (entry.type === "assistant" ? [entry.text] : []))
    .join("\n");

const check = (name: string, ok: boolean, detail: string) =>
  Effect.sync(() => {
    console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `: ${detail}`}`);
    if (!ok) process.exitCode = 1;
  });

const imageAttachment = (client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# image attachment");
    const bytes = greenPng();
    const upload = yield* client.prepareUpload({
      name: "swatch.png",
      mimeType: "image/png",
      sizeBytes: bytes.length,
    });
    const response = yield* Effect.promise(() =>
      fetch(new URL(upload.uploadUrl, httpBaseUrl), {
        method: "POST",
        headers: { "Content-Type": "image/png" },
        body: bytes,
      }),
    );
    yield* check("upload accepted", response.ok, `HTTP ${response.status}`);
    const id = yield* client.start({
      prompt: {
        text: "What colour is the attached image? Answer with one word.",
        attachments: [upload.attachmentId],
      },
      model,
    });
    const transcript = yield* followSession(client, id, isFinished);
    const user = transcript.entries.find((entry) => entry.type === "user");
    yield* check(
      "attachment shown with a URL",
      user?.type === "user" &&
        user.attachments.some((attachment) => attachment.url !== ""),
      JSON.stringify(user),
    );
    yield* check(
      "model saw green",
      /green/i.test(replies(transcript)),
      replies(transcript),
    );
  });

const approval = (client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# approval");
    const id = yield* client.start({
      prompt: {
        text: "Run this shell command: echo approved > approved.txt. Then reply with exactly: written",
        attachments: [],
      },
      model,
      access: "ask",
    });
    const waiting = yield* followSession(
      client,
      id,
      (t) => t.requests.length > 0 || isFinished(t),
    );
    const request = waiting.requests[0];
    yield* check(
      "asked for approval",
      request?.type === "approval",
      JSON.stringify(waiting.requests),
    );
    if (request?.type !== "approval") return;
    yield* client.respond({
      id,
      requestId: request.id,
      response: { type: "approval", decision: "allow" },
    });
    const transcript = yield* followSession(client, id, isFinished);
    yield* check(
      "command ran after approval",
      transcript.entries.some(
        (entry) => entry.type === "tool" && entry.status === "done",
      ),
      JSON.stringify(
        transcript.entries.filter((entry) => entry.type === "tool"),
      ),
    );
  });

const question = (client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# question");
    const id = yield* client.start({
      prompt: {
        text: "Use your AskUserQuestion tool to ask me whether I prefer cats or dogs, with those two options. Then reply with exactly my answer.",
        attachments: [],
      },
      model,
    });
    const waiting = yield* followSession(
      client,
      id,
      (t) => t.requests.length > 0 || isFinished(t),
    );
    const request = waiting.requests[0];
    yield* check(
      "asked a question",
      request?.type === "questions",
      JSON.stringify(waiting.requests),
    );
    if (request?.type !== "questions") return;
    const first = request.questions[0]!;
    yield* client.respond({
      id,
      requestId: request.id,
      response: { type: "questions", answers: { [first.id]: ["Dogs"] } },
    });
    const transcript = yield* followSession(client, id, isFinished);
    yield* check(
      "answer reached the agent",
      /dogs/i.test(replies(transcript)),
      replies(transcript),
    );
  });

const stop = (client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# stop");
    const id = yield* client.start({
      prompt: {
        text: "Run this shell command and wait for it: sleep 60",
        attachments: [],
      },
      model,
    });
    yield* followSession(client, id, (t) =>
      t.entries.some(
        (entry) => entry.type === "tool" && entry.status === "running",
      ),
    );
    yield* client.stop({ id });
    const transcript = yield* followSession(
      client,
      id,
      (t) => t.session.status === "idle",
    );
    yield* check(
      "stopped",
      transcript.session.status === "idle",
      transcript.session.status,
    );
  });

const sessionCount = (client: SessionsClient) =>
  client.list().pipe(
    Stream.runHead,
    Effect.map((sessions) =>
      sessions._tag === "Some" ? sessions.value.length : 0,
    ),
  );

// The harness's own subagents stay inside the session: they show in its
// transcript, never as sessions of their own.
const subagent = (client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# subagent");
    const before = yield* sessionCount(client);
    const id = yield* client.start({
      prompt: {
        text: "Use your Agent tool to start one subagent, and have it work out 17 times 23. When it reports back, reply with only the number.",
        attachments: [],
      },
      model,
    });
    const transcript = yield* followSession(client, id, isFinished);
    yield* check(
      "subagent ran",
      transcript.entries.some(
        (entry) => entry.type === "tool" && entry.kind === "agent",
      ),
      "no agent entry in the transcript",
    );
    yield* check(
      "subagent answer reached the session",
      replies(transcript).includes("391"),
      replies(transcript),
    );
    const after = yield* sessionCount(client);
    yield* check(
      "subagent isn't listed as a session",
      after === before + 1,
      `${after - before} new sessions`,
    );
  });

const program = Effect.gen(function* () {
  const client = yield* makeSessionsClient(
    sessionsSocketUrl({
      httpBaseUrl,
      bearerToken: Effect.succeed(bearerToken),
    }),
  );
  const model = yield* readyModel(client, providerId, modelId);
  for (const scenario of [imageAttachment, approval, question, stop, subagent])
    yield* scenario(client, model).pipe(
      Effect.catchCause((cause) => check(scenario.name, false, String(cause))),
    );
});

await Effect.runPromise(Effect.scoped(program));
process.exit(process.exitCode ?? 0);
