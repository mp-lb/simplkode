// simplkode dev tool (not from T3 Code): runs real sessions through the
// sessions interface covering an image attachment, an approval, a chat's
// repos as its agent's working folders, a question, stopping, a harness's own
// subagent (and stopping one), rewinding to an earlier message, a delegated
// subagent and resuming a session
// after a server restart, and exits non-zero if any of them misbehaves. It
// also restarts the server mid-turn and checks the turn carries on, checks
// the app's session labels (snooze, archive, pin, notes), drafts, uploads and
// import records are kept, and imports a Claude conversation into a new
// session that carries it on, and serves an image on disk to clients.
//
//   pnpm --filter @mp-lb/simplkode-server e2e [provider] [model]
//
// E2E_SCENARIOS=subagent,subagentStop runs only the named scenarios.
// remoteControl reaches this server like a phone would: through the fleet on
// a relay, with the same sessions and app clients the window uses (signed in
// to the relay with a stand-in account).
import { makeAppClient } from "@mp-lb/simplkode-app";
import { serveDevices, simplkodeAdapter } from "@mp-lb/simplkode-remote-bridge";
import {
  computerWebSocket,
  type DeviceKeys,
  driveComputers,
  type FleetSend,
  joinFleet,
  newDeviceKeys,
} from "@mp-lb/simplkode-remote-protocol";
import { startRelay } from "@mp-lb/simplkode-remote-relay";
import {
  descriptorCheck,
  makeSessionsClient,
  SERVER_DESCRIPTOR_PATH,
  sessionsSocketUrl,
  type ModelChoice,
  type SessionId,
  type SessionsClient,
  type ToolEntry,
  type Upload,
  type Transcript,
} from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Stream from "effect/Stream";

import { followSession } from "./dev/followSession.ts";
import { greenPng } from "./dev/greenPng.ts";
import { isFinished } from "./dev/isFinished.ts";
import { readyModel } from "./dev/readyModel.ts";
import { startDevServer } from "./dev/startDevServer.ts";

const providerId = process.argv[2] ?? "claude";
const modelId = process.argv[3];
const { httpBaseUrl, bearerToken, home } = await startDevServer();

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
    // The dev server keeps chats in its state folder (the desktop app uses ~/Documents).
    const folder = join(home, "userdata", "chats", model.provider, id);
    yield* check(
      "chat has its folder",
      existsSync(join(folder, "chat.json")) && existsSync(join(folder, "work")),
      folder,
    );
    yield* check(
      "attachment stored in the chat's folder",
      readdirSync(join(folder, "attachments")).some((name) =>
        name.endsWith(".png"),
      ),
      readdirSync(folder).join(", "),
    );
    if (model.provider === "claude")
      yield* check(
        "chat links Claude's transcript, which has the session's id",
        existsSync(join(folder, "claude.jsonl")),
        readlinkSync(join(folder, "claude.jsonl")),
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

// Rewinds past a second turn, as "Edit from here" does, and checks the agent
// forgot it: both the transcript and the provider's own conversation.
const rewind = (client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# rewind");
    const repliesDone = (count: number) => (t: Transcript) =>
      t.session.status === "idle" &&
      t.entries.filter(
        (entry) => entry.type === "assistant" && !entry.streaming,
      ).length >= count;
    const id = yield* client.start({
      prompt: {
        text: "Remember the word ALPHA. Reply with exactly: ok",
        attachments: [],
      },
      model,
    });
    yield* followSession(client, id, repliesDone(1));
    yield* client.send({
      id,
      prompt: {
        text: "Now forget ALPHA and remember the word BRAVO instead. Reply with exactly: ok",
        attachments: [],
      },
    });
    yield* followSession(client, id, repliesDone(2));
    const snapshot = yield* client.watchFeed({ id }).pipe(Stream.runHead);
    const feed =
      snapshot._tag === "Some" && snapshot.value.type === "snapshot"
        ? snapshot.value.state
        : null;
    const firstTurn = feed?.checkpoints
      .filter((checkpoint) => checkpoint.appRunOrdinal !== null)
      .toSorted((a, b) => (a.appRunOrdinal ?? 0) - (b.appRunOrdinal ?? 0))[0];
    yield* check(
      "first turn has a checkpoint",
      firstTurn !== undefined,
      JSON.stringify(feed?.checkpoints),
    );
    if (firstTurn === undefined) return;
    yield* client.rewind({
      id,
      checkpointId: firstTurn.id,
      scopeId: firstTurn.scopeId,
    });
    const rewound = yield* followSession(client, id, () => true);
    const prompts = rewound.entries.filter((entry) => entry.type === "user");
    yield* check(
      "second turn left the transcript",
      prompts.length === 1 && !/BRAVO/.test(JSON.stringify(rewound.entries)),
      JSON.stringify(rewound.entries),
    );
    yield* client.send({
      id,
      prompt: {
        text: "Which word are you remembering? Reply with exactly that word.",
        attachments: [],
      },
    });
    const transcript = yield* followSession(client, id, repliesDone(2));
    const last = transcript.entries.findLast(
      (entry) => entry.type === "assistant",
    );
    const answer = last?.type === "assistant" ? last.text : "";
    yield* check(
      "agent forgot the rewound turn",
      /ALPHA/.test(answer) && !/BRAVO/.test(answer),
      answer,
    );
  });

// Deliberately name neither the marking tool nor a sleep timer. Exercise Claude's instructions.
const backgroundWait = (client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    if (model.provider !== "claude") return;
    const id = yield* client.start({
      model,
      access: "full",
      prompt: {
        text: [
          "Run this simulated test suite once with Bash run_in_background=true:",
          "node -e \"setTimeout(() => console.log('SUITE_PASSED'), 25000)\"",
          "Use the description 'Run simulated tests'. You need its result.",
          "End your turn with STARTED while waiting. Do not poll.",
          "When the completion wakes you, reply with the output and stop.",
        ].join("\n"),
        attachments: [],
      },
    });
    const waiting = yield* followSession(client, id, (t) =>
      t.session.status === "background" || isFinished(t) || t.session.status === "failed",
    );
    yield* check("waiting for the suite", waiting.session.status === "background", replies(waiting));
    const list = yield* client.list().pipe(Stream.runHead);
    const row = list._tag === "Some" ? list.value.find((session) => session.id === id) : undefined;
    yield* check(
      "sidebar reports the same wait",
      row?.status === "background" && row.waitReasons?.[0] === "Run simulated tests",
      JSON.stringify(row),
    );
    const done = yield* followSession(client, id, (t) =>
      isFinished(t) && replies(t).includes("SUITE_PASSED"),
    );
    yield* check("wait cleared after wake", !done.session.waitReasons, replies(done));
  });

const listedIds = (client: SessionsClient) =>
  client.list().pipe(
    Stream.runHead,
    Effect.map((sessions) =>
      sessions._tag === "Some"
        ? sessions.value.map((session) => session.id)
        : [],
    ),
  );

const sessionCount = (client: SessionsClient) =>
  listedIds(client).pipe(Effect.map((ids) => ids.length));

const agentEntries = (transcript: Transcript) =>
  transcript.entries.filter(
    (entry): entry is ToolEntry =>
      entry.type === "tool" && entry.kind === "agent",
  );

/** Whether `send` to the session fails with a rejected SessionError. */
const sendRefused = (client: SessionsClient, id: SessionId) =>
  client.send({ id, prompt: { text: "Hello?", attachments: [] } }).pipe(
    Effect.as(false),
    Effect.catchTag("SessionError", (error) =>
      Effect.succeed(error.reason === "rejected"),
    ),
  );

/** The id of the first subagent session the transcript links, if any. */
const linkedChild = (transcript: Transcript) =>
  agentEntries(transcript).find((entry) => entry.childSessionId !== undefined)
    ?.childSessionId;

/**
 * Watches a session until it has been seen running and then idle, and returns
 * every status the watch showed.
 */
const watchRunThenIdle = (client: SessionsClient, id: SessionId) =>
  Effect.gen(function* () {
    const seen: Array<string> = [];
    const transcript = yield* followSession(client, id, (t) => {
      if (seen.at(-1) !== t.session.status) seen.push(t.session.status);
      return seen.includes("running") && t.session.status === "idle";
    });
    return { seen, transcript };
  });

// The harness's own subagents stay inside the session: they show in its
// transcript, never as sessions of their own. Its session runs while it does.
const subagent = (client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# subagent");
    const before = yield* sessionCount(client);
    const id = yield* client.start({
      prompt: {
        text: "Use your Agent tool to start one subagent, and have it first run this shell command and wait for it: sleep 8. Then have it work out 17 times 23. When it reports back, reply with only the number.",
        attachments: [],
      },
      model,
    });
    const linked = yield* followSession(
      client,
      id,
      (t) => linkedChild(t) !== undefined || isFinished(t),
    );
    const linkedId = linkedChild(linked);
    const [childRun, transcript] = yield* Effect.all(
      [
        linkedId === undefined
          ? Effect.succeed(null)
          : watchRunThenIdle(client, linkedId),
        followSession(client, id, isFinished),
      ],
      { concurrency: "unbounded" },
    );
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
    const childId = linkedChild(transcript);
    yield* check(
      "subagent entry links its session",
      childId !== undefined && childId === linkedId,
      JSON.stringify(agentEntries(transcript)),
    );
    if (childId === undefined) return;
    yield* check(
      "subagent session's watched status ran, then idled",
      childRun !== null &&
        childRun.seen.includes("running") &&
        childRun.transcript.session.status === "idle",
      JSON.stringify(childRun?.seen),
    );
    const child = yield* followSession(client, childId, () => true);
    yield* check(
      "subagent session can be watched",
      child.session.id === childId && child.session.parentId === id,
      JSON.stringify(child.session),
    );
    yield* check(
      "finished subagent session reads idle",
      child.session.status === "idle",
      child.session.status,
    );
    yield* check(
      "subagent session takes no messages",
      !child.session.takesMessages,
      JSON.stringify(child.session),
    );
    yield* check(
      "send to the subagent is refused",
      yield* sendRefused(client, childId),
      "send was accepted",
    );
  });

// Stopping a harness's own subagent stops it through its parent, which then
// carries on rather than getting stuck.
const subagentStop = (client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# subagent stop");
    const id = yield* client.start({
      prompt: {
        text: "Use your Agent tool to start one subagent, and have it run this shell command and wait for it: sleep 150. When it reports back, whatever happened, reply with exactly: finished",
        attachments: [],
      },
      model,
    });
    const linked = yield* followSession(
      client,
      id,
      (t) => linkedChild(t) !== undefined || isFinished(t),
    );
    const childId = linkedChild(linked);
    yield* check(
      "subagent entry links its session",
      childId !== undefined,
      JSON.stringify(agentEntries(linked)),
    );
    if (childId === undefined) return;
    const running = yield* followSession(
      client,
      childId,
      (t) =>
        t.session.status === "running" &&
        t.entries.some(
          (entry) => entry.type === "tool" && entry.status === "running",
        ),
    );
    yield* check(
      "subagent session runs its command",
      running.session.status === "running",
      running.session.status,
    );
    const stoppedAt = Date.now();
    yield* client.stop({ id: childId });
    const stopped = yield* followSession(
      client,
      childId,
      (t) => t.session.status === "idle",
    );
    const seconds = (Date.now() - stoppedAt) / 1000;
    yield* check(
      "stopped subagent session idles promptly",
      stopped.session.status === "idle" && seconds < 60,
      `${stopped.session.status} after ${seconds}s`,
    );
    // Claude wakes the parent with the stopped task's notification, so it
    // can idle for a moment before replying.
    const parent = yield* followSession(
      client,
      id,
      (t) => t.session.status === "idle" && /finished/i.test(replies(t)),
    );
    yield* check(
      "parent carries on and finishes",
      parent.session.status === "idle" &&
        agentEntries(parent).every((entry) => entry.status !== "running"),
      `${parent.session.status} ${JSON.stringify(agentEntries(parent))}`,
    );
    yield* check(
      "parent replied after the stop",
      /finished/i.test(replies(parent)),
      replies(parent),
    );
  });

const delegatedFinished = (answer: string) => (transcript: Transcript) =>
  transcript.session.status === "idle" && replies(transcript).includes(answer);

// A delegated subagent runs as a session of its own: the parent's transcript
// links it, its result wakes the parent, and the user can message it.
const delegatedSubagent = (client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# delegated subagent");
    const id = yield* client.start({
      prompt: {
        text: "Use the delegate_task tool to start one subagent with this task: 'Work out 19 times 21. Reply with only the number.' Don't work it out yourself. When the subagent's result reaches you, reply with only that number.",
        attachments: [],
      },
      model,
    });
    const transcript = yield* followSession(
      client,
      id,
      delegatedFinished("399"),
    );
    const childId = agentEntries(transcript).find(
      (entry) => entry.childSessionId !== undefined,
    )?.childSessionId;
    yield* check(
      "parent's transcript links the delegated session",
      childId !== undefined,
      JSON.stringify(agentEntries(transcript)),
    );
    yield* check(
      "result reached the parent's reply",
      replies(transcript).includes("399"),
      replies(transcript),
    );
    if (childId === undefined) return;
    const listed = yield* listedIds(client);
    yield* check(
      "delegated session isn't listed",
      listed.includes(id) && !listed.includes(childId),
      JSON.stringify(listed),
    );
    const child = yield* followSession(
      client,
      childId,
      delegatedFinished("399"),
    );
    yield* check(
      "delegated session has the parent",
      child.session.parentId === id && child.session.takesMessages,
      JSON.stringify(child.session),
    );
    yield* check(
      "delegated session did the work",
      replies(child).includes("399"),
      replies(child),
    );
    yield* client.send({
      id: childId,
      prompt: {
        text: "Now add 1 to that number. Reply with only the number.",
        attachments: [],
      },
    });
    const followUp = yield* followSession(
      client,
      childId,
      delegatedFinished("400"),
    );
    yield* check(
      "delegated session answered a follow-up",
      replies(followUp).includes("400"),
      replies(followUp),
    );
  });

// A second server in its own home, restarted between turns, so the follow-up
// has to resume the provider's saved session.
const resumeAfterRestart = (_client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# resume after restart");
    const port = 3796;
    const connect = (server: { httpBaseUrl: string; bearerToken: string }) =>
      makeSessionsClient(
        sessionsSocketUrl({
          httpBaseUrl: server.httpBaseUrl,
          bearerToken: Effect.succeed(server.bearerToken),
        }),
      );
    const first = yield* Effect.promise(() => startDevServer(port));
    const id = yield* Effect.scoped(
      Effect.gen(function* () {
        const client = yield* connect(first);
        const id = yield* client.start({
          prompt: {
            text: "Remember the code word 'pelican'. Reply with just OK.",
            attachments: [],
          },
          model,
        });
        yield* followSession(client, id, isFinished);
        return id;
      }),
    );
    yield* Effect.promise(() => first.stop());
    const second = yield* Effect.promise(() =>
      startDevServer(port, first.home),
    );
    yield* Effect.scoped(
      Effect.gen(function* () {
        const client = yield* connect(second);
        yield* client.send({
          id,
          prompt: {
            text: "What was the code word? Reply with just the word.",
            attachments: [],
          },
        });
        const transcript = yield* followSession(
          client,
          id,
          (transcript) =>
            isFinished(transcript) &&
            transcript.entries.findLastIndex(
              (entry) => entry.type === "assistant",
            ) >
              transcript.entries.findLastIndex(
                (entry) => entry.type === "user",
              ),
        );
        yield* check(
          "resumed session remembers earlier turns",
          /pelican/i.test(replies(transcript)),
          JSON.stringify(transcript.entries),
        );
      }),
    );
    yield* Effect.promise(() => second.stop());
  });

// The server stops while a turn runs; after the restart the turn carries on.
const continueAfterRestart = (_client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# continue after restart");
    const port = 3797;
    const connect = (server: { httpBaseUrl: string; bearerToken: string }) =>
      makeSessionsClient(
        sessionsSocketUrl({
          httpBaseUrl: server.httpBaseUrl,
          bearerToken: Effect.succeed(server.bearerToken),
        }),
      );
    const first = yield* Effect.promise(() => startDevServer(port));
    const id = yield* Effect.scoped(
      Effect.gen(function* () {
        const client = yield* connect(first);
        const id = yield* client.start({
          prompt: {
            text: "Run `sleep 15` with the Bash tool. When it finishes, reply with just the word kingfisher.",
            attachments: [],
          },
          model,
          access: "full",
        });
        yield* followSession(client, id, (transcript) =>
          transcript.entries.some((entry) => entry.type === "tool"),
        );
        return id;
      }),
    );
    yield* Effect.promise(() => first.stop());
    const second = yield* Effect.promise(() =>
      startDevServer(port, first.home),
    );
    yield* Effect.scoped(
      Effect.gen(function* () {
        const client = yield* connect(second);
        const transcript = yield* followSession(client, id, (transcript) =>
          /kingfisher/i.test(replies(transcript)),
        ).pipe(Effect.timeout("3 minutes"), Effect.option);
        yield* check(
          "interrupted turn carries on after restart",
          transcript._tag === "Some",
          "no reply after the restart",
        );
      }),
    );
    yield* Effect.promise(() => second.stop());
  });

// The app's labels on a second server: snoozing and settling are kept across a
// restart, and clearing them removes them. No agent runs.
const sessionLabels = (_client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# session labels");
    const port = 3798;
    const id = "labels-e2e" as SessionId;
    const until = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const connect = (server: { httpBaseUrl: string; bearerToken: string }) =>
      makeAppClient(
        sessionsSocketUrl({
          httpBaseUrl: server.httpBaseUrl,
          bearerToken: Effect.succeed(server.bearerToken),
          path: "/app",
        }),
      );
    const labelsOf = (app: Effect.Success<ReturnType<typeof connect>>) =>
      app.labels().pipe(
        Stream.runHead,
        Effect.map((labels) => (labels._tag === "Some" ? labels.value : [])),
      );
    let keptUpload: Upload["attachmentId"] | null = null;
    const first = yield* Effect.promise(() => startDevServer(port));
    yield* Effect.scoped(
      Effect.gen(function* () {
        const app = yield* connect(first);
        yield* app.snooze({ id, until });
        const snoozed = yield* labelsOf(app);
        yield* check(
          "snooze is stored",
          snoozed.some(
            (l) => l.id === id && l.snoozedUntil === until && !l.archived,
          ),
          JSON.stringify(snoozed),
        );
        yield* app.archive({ id, archived: true });
        yield* app.saveDraft({
          id: "draft:e2e",
          content: {
            sessionId: null,
            title: null,
            text: "Write up the billing task",
            attachments: [],
            model,
            access: null,
            tags: ["billing"],
            notes: "For Friday",
            pinned: true,
            repoIds: [],
            worktrees: false,
            userSet: [],
          },
        });
        yield* app.saveDraft({
          id: "draft:empty",
          content: {
            sessionId: null,
            title: null,
            text: "  ",
            attachments: [],
            model: null,
            access: null,
            tags: [],
            notes: "",
            pinned: false,
            repoIds: [],
            worktrees: false,
            userSet: [],
          },
        });
        // An attachment uploaded before a restart can be sent after it.
        const sessions = yield* makeSessionsClient(
          sessionsSocketUrl({
            httpBaseUrl: first.httpBaseUrl,
            bearerToken: Effect.succeed(first.bearerToken),
          }),
        );
        const bytes = greenPng();
        const upload = yield* sessions.prepareUpload({
          name: "kept.png",
          mimeType: "image/png",
          sizeBytes: bytes.length,
        });
        yield* Effect.promise(() =>
          fetch(new URL(upload.uploadUrl, first.httpBaseUrl), {
            method: "POST",
            headers: { "Content-Type": "image/png" },
            body: bytes,
          }),
        );
        keptUpload = upload.attachmentId;
      }),
    );
    yield* Effect.promise(() => first.stop());
    const second = yield* Effect.promise(() =>
      startDevServer(port, first.home),
    );
    yield* Effect.scoped(
      Effect.gen(function* () {
        const app = yield* connect(second);
        const drafts = yield* app.drafts().pipe(
          Stream.runHead,
          Effect.map((found) => (found._tag === "Some" ? found.value : [])),
        );
        yield* check(
          "drafts survive a restart, and empty ones aren't kept",
          drafts.some(
            (draft) =>
              draft.id === "draft:e2e" &&
              draft.text === "Write up the billing task" &&
              draft.model?.model === model.model &&
              draft.tags.join() === "billing" &&
              draft.notes === "For Friday" &&
              draft.pinned,
          ) && !drafts.some((draft) => draft.id === "draft:empty"),
          JSON.stringify(drafts),
        );
        const sessions = yield* makeSessionsClient(
          sessionsSocketUrl({
            httpBaseUrl: second.httpBaseUrl,
            bearerToken: Effect.succeed(second.bearerToken),
          }),
        );
        const started = yield* sessions
          .start({
            prompt: {
              text: "Reply with just OK.",
              attachments: keptUpload === null ? [] : [keptUpload],
            },
            model,
          })
          .pipe(
            Effect.as(true),
            Effect.catch(() => Effect.succeed(false)),
          );
        yield* check(
          "an upload made before a restart can be sent after it",
          keptUpload !== null && started,
          String(keptUpload),
        );
        const archived = yield* labelsOf(app);
        yield* check(
          "archiving wakes the session and survives a restart",
          archived.some(
            (l) =>
              l.id === id &&
              l.snoozedUntil === null &&
              l.archived &&
              l.archivedAt !== null,
          ),
          JSON.stringify(archived),
        );
        yield* app.archive({ id, archived: false });
        const cleared = yield* labelsOf(app);
        yield* check(
          "unarchiving (as a reply does) removes the labels",
          !cleared.some((l) => l.id === id),
          JSON.stringify(cleared),
        );
        yield* app.pin({ id, pinned: true });
        const pinnedLabels = yield* labelsOf(app);
        yield* check(
          "pin is stored",
          pinnedLabels.some((l) => l.id === id && l.pinnedAt !== null),
          JSON.stringify(pinnedLabels),
        );
        yield* app.movePin({ id, position: -5 });
        const moved = yield* labelsOf(app);
        yield* check(
          "a pinned session can be moved among the pinned",
          moved.some((l) => l.id === id && l.pinPosition === -5),
          JSON.stringify(moved),
        );
        yield* app.archive({ id, archived: false });
        const replied = yield* labelsOf(app);
        yield* check(
          "a reply (unarchiving) keeps the pin",
          replied.some((l) => l.id === id && l.pinnedAt !== null),
          JSON.stringify(replied),
        );
        yield* app.archive({ id, archived: true });
        const archivedPin = yield* labelsOf(app);
        yield* check(
          "archiving unpins",
          archivedPin.some(
            (l) => l.id === id && l.archived && l.pinnedAt === null,
          ),
          JSON.stringify(archivedPin),
        );
        yield* app.archive({ id, archived: false });
        const other = "labels-e2e-other" as SessionId;
        yield* app.setTags({ id, tags: ["bug", "client"] });
        yield* app.setTags({ id: other, tags: ["bugs"] });
        yield* app.renameTag({ from: "bug", to: "bugs" });
        const renamed = yield* labelsOf(app);
        yield* check(
          "renaming a tag renames it everywhere, merging duplicates",
          renamed.some(
            (l) => l.id === id && l.tags.join(",") === "bugs,client",
          ) &&
            renamed.some((l) => l.id === other && l.tags.join(",") === "bugs"),
          JSON.stringify(renamed),
        );
        yield* app.deleteTag({ tag: "bugs" });
        const deleted = yield* labelsOf(app);
        yield* check(
          "deleting a tag removes it everywhere",
          deleted.some((l) => l.id === id && l.tags.join(",") === "client") &&
            !deleted.some((l) => l.tags.includes("bugs")),
          JSON.stringify(deleted),
        );
        yield* app.setTags({ id, tags: [] });
        yield* app.setTags({ id: other, tags: [] });
        yield* app.setNotes({ id, notes: "Waiting on the client's reply." });
        const noted = yield* labelsOf(app);
        yield* check(
          "notes are stored",
          noted.some(
            (l) => l.id === id && l.notes === "Waiting on the client's reply.",
          ),
          JSON.stringify(noted),
        );
        // A new chat gets its draft's labels in three calls at once.
        yield* Effect.all(
          [
            app.setTags({ id: other, tags: ["together"] }),
            app.setNotes({ id: other, notes: "Set together" }),
            app.pin({ id: other, pinned: true }),
          ],
          { concurrency: "unbounded" },
        );
        const together = yield* labelsOf(app);
        yield* check(
          "label changes made at once all stick",
          together.some(
            (l) =>
              l.id === other &&
              l.tags.join() === "together" &&
              l.notes === "Set together" &&
              l.pinnedAt !== null,
          ),
          JSON.stringify(together),
        );
        yield* app.setTags({ id: other, tags: [] });
        yield* app.setNotes({ id: other, notes: "" });
        yield* app.pin({ id: other, pinned: false });
        yield* app.setNotes({ id, notes: "  " });
        yield* app.markRead({ id, read: true });
        const read = yield* labelsOf(app);
        yield* check(
          "marking read stores when",
          read.some((l) => l.id === id && l.readAt !== null),
          JSON.stringify(read),
        );
        yield* app.markRead({ id, read: false });
        const unread = yield* labelsOf(app);
        yield* check(
          "marking unread clears it",
          !unread.some((l) => l.id === id && l.readAt !== null),
          JSON.stringify(unread),
        );
        const older = "import-e2e-1" as SessionId;
        const newer = "import-e2e-2" as SessionId;
        yield* app.recordImport({ id: older, source: "t3:e2e" });
        yield* app.recordImport({ id: newer, source: "t3:e2e" });
        const imports = yield* labelsOf(app);
        yield* check(
          "importing a chat again archives the earlier copy",
          imports.some((l) => l.id === older && l.archived) &&
            !imports.some((l) => l.id === newer && l.archived),
          JSON.stringify(imports),
        );
      }),
    );
    yield* Effect.promise(() => second.stop());
  });

// A Claude conversation imported into a new session carries on from where it was.
const remoteControl = (client: SessionsClient) =>
  Effect.gen(function* () {
    console.log("\n# remote control");
    const relay = yield* Effect.acquireRelease(
      Effect.promise(() =>
        startRelay({ verifyToken: async () => "e2e-account" }),
      ),
      (started) => Effect.promise(() => started.stop()),
    );
    // This server joins the fleet to serve; the phone joins it to drive.
    const deviceKeys: Record<string, DeviceKeys> = {
      "e2e-computer": newDeviceKeys(),
      "e2e-phone": newDeviceKeys(),
    };
    const join = <Drive, Serve>(
      id: string,
      parts: {
        readonly drive?: (send: FleetSend) => Drive;
        readonly serve?: (send: FleetSend) => Serve;
      },
    ) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          joinFleet({
            relayUrl: relay.url,
            token: async () => "e2e-token",
            device: { id, name: id },
            keys: deviceKeys[id]!,
            drive: parts.drive,
            serve: parts.serve,
          }),
        ),
        (joined) => Effect.sync(() => joined.close()),
      );
    yield* join("e2e-computer", {
      serve: (send) =>
        serveDevices({
          self: "e2e-computer",
          keys: deviceKeys["e2e-computer"]!,
          send,
          allowed: () => true,
          adapter: simplkodeAdapter({
            httpBaseUrl,
            bearerToken: async () => bearerToken,
            appVersion: "e2e",
          }),
        }),
    });
    const phone = yield* join("e2e-phone", {
      drive: (send) =>
        driveComputers({
          self: "e2e-phone",
          keys: deviceKeys["e2e-phone"]!,
          send,
          descriptorPath: SERVER_DESCRIPTOR_PATH,
          checkVersion: descriptorCheck,
        }),
    });
    const drive = phone.drive!;
    const online = () =>
      drive.computers().find((one) => one.id === "e2e-computer")?.state
        .status === "online";
    for (let tries = 0; !online() && tries < 200; tries++)
      yield* Effect.sleep("50 millis");
    yield* check(
      "a phone reaches the computer, end-to-end encrypted",
      online(),
      JSON.stringify(drive.computers()),
    );
    const webSocket = computerWebSocket(drive, "e2e-computer");
    const remoteSessions = yield* makeSessionsClient(
      Effect.succeed("remote:/sessions"),
      { webSocket },
    );
    const remoteApp = yield* makeAppClient(Effect.succeed("remote:/app"), {
      webSocket,
    });
    const direct = yield* listedIds(client);
    const remote = yield* listedIds(remoteSessions);
    yield* check(
      "a phone lists the same sessions through the relay",
      remote.length === direct.length &&
        direct.every((id) => remote.includes(id)),
      JSON.stringify({ direct, remote }),
    );
    const id = "remote-e2e" as SessionId;
    yield* remoteApp.setNotes({ id, notes: "Written from the phone" });
    const app = yield* makeAppClient(
      sessionsSocketUrl({
        httpBaseUrl,
        bearerToken: Effect.succeed(bearerToken),
        path: "/app",
      }),
    );
    const labels = yield* app.labels().pipe(
      Stream.runHead,
      Effect.map((found) => (found._tag === "Some" ? found.value : [])),
    );
    yield* check(
      "a phone's change reaches the server",
      labels.some((l) => l.id === id && l.notes === "Written from the phone"),
      JSON.stringify(labels),
    );
    yield* app.setNotes({ id, notes: "" });
  }).pipe(Effect.scoped);

const importConversation = (client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# import a conversation");
    if (model.provider !== "claude") return;
    const original = yield* client.start({
      prompt: {
        text: "Remember the code word 'periwinkle'. Reply with just OK.",
        attachments: [],
      },
      model,
    });
    yield* followSession(client, original, isFinished);
    const source = realpathSync(
      join(home, "userdata", "chats", "claude", original, "claude.jsonl"),
    );
    const id = yield* client.import({
      transcript: source,
      model,
      title: "Imported check",
    });
    yield* check("import makes a new session", id !== original, id);
    const imported = yield* followSession(
      client,
      id,
      (transcript) => transcript.entries.length > 0,
    );
    yield* check(
      "imported session shows the earlier messages",
      imported.entries.some(
        (entry) => entry.type === "user" && /periwinkle/.test(entry.text),
      ) && imported.entries.some((entry) => entry.type === "assistant"),
      JSON.stringify(imported.entries),
    );
    const question = "What was the code word? Reply with just the word.";
    yield* client.send({ id, prompt: { text: question, attachments: [] } });
    const transcript = yield* followSession(
      client,
      id,
      (transcript) =>
        transcript.session.status === "idle" &&
        transcript.entries.findLastIndex(
          (entry) => entry.type === "assistant" && !entry.streaming,
        ) >
          transcript.entries.findIndex(
            (entry) => entry.type === "user" && entry.text === question,
          ) &&
        transcript.entries.some(
          (entry) => entry.type === "user" && entry.text === question,
        ),
    );
    yield* check(
      "imported session remembers the conversation",
      /periwinkle/i.test(replies(transcript).split(question).at(-1) ?? ""),
      JSON.stringify(transcript.entries.slice(-2)),
    );
    // Claude itself appends bookkeeping to the original after its turn, so
    // check only that nothing of the new session went there.
    const listed = yield* client.list().pipe(Stream.runHead);
    const importedSession =
      listed._tag === "Some"
        ? listed.value.find((one) => one.id === id)
        : undefined;
    yield* check(
      "the session list says when the agent last replied",
      importedSession?.lastReplyAt != null,
      JSON.stringify(importedSession),
    );
    yield* check(
      "the original transcript is left to the original session",
      !readFileSync(source, "utf8").includes(id),
      source,
    );
    const copy = join(home, "userdata", "chats", "claude", id, "claude.jsonl");
    yield* check(
      "the copy is the new session's own transcript",
      existsSync(copy) &&
        readFileSync(copy, "utf8").includes(`"sessionId":"${id}"`),
      copy,
    );
  });

// An image on this machine gets a URL clients can load; other files don't.
const localImage = (client: SessionsClient, _model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# local image");
    const folder = mkdtempSync(join(tmpdir(), "simplkode-image-"));
    const image = join(folder, "shot.png");
    writeFileSync(image, greenPng());
    writeFileSync(join(folder, "notes.txt"), "secret");
    const url = yield* client.fileUrl({ path: image });
    const response = yield* Effect.promise(() =>
      fetch(new URL(url, httpBaseUrl)),
    );
    yield* check(
      "an image on disk loads from its URL",
      response.ok && response.headers.get("content-type") === "image/png",
      `HTTP ${response.status} ${response.headers.get("content-type")}`,
    );
    const refused = yield* client
      .fileUrl({ path: join(folder, "notes.txt") })
      .pipe(
        Effect.as(false),
        Effect.catch(() => Effect.succeed(true)),
      );
    yield* check("other files are refused", refused, "notes.txt got a URL");
  });

/**
 * Writes `file` with the agent's file tool under `edits` access, and says
 * whether it asked first. An approval is denied, so nothing is written then.
 */
const editAsks = (
  client: SessionsClient,
  model: ModelChoice,
  file: string,
  folders?: ReadonlyArray<string>,
) =>
  Effect.gen(function* () {
    const id = yield* client.start({
      prompt: {
        text: `Use your file writing tool (not a shell command) to create the file ${file} containing exactly: hello. Don't try any other way if it's refused. Then reply with exactly: done`,
        attachments: [],
      },
      model,
      access: "edits",
      ...(folders === undefined ? {} : { folders }),
    });
    const waiting = yield* followSession(
      client,
      id,
      (t) => t.requests.length > 0 || isFinished(t),
    );
    const request = waiting.requests[0];
    if (request?.type === "approval") {
      yield* client.respond({
        id,
        requestId: request.id,
        response: { type: "approval", decision: "deny" },
      });
      yield* followSession(client, id, isFinished);
    }
    return { id, asked: request?.type === "approval" };
  });

// A chat's repos are its agent's working folders: under `edits`, edits there
// go through without asking, and edits outside the chat and its repos ask.
const repoFolders = (client: SessionsClient, model: ModelChoice) =>
  Effect.gen(function* () {
    console.log("\n# repo folders");
    const repo = mkdtempSync(join(tmpdir(), "simplkode-repo-"));
    const outside = mkdtempSync(join(tmpdir(), "simplkode-outside-"));

    const inRepo = yield* editAsks(client, model, join(repo, "inside.txt"), [
      repo,
    ]);
    const chatFile = join(
      home,
      "userdata",
      "chats",
      model.provider,
      inRepo.id,
      "chat.json",
    );
    yield* check(
      "chat.json records the chat's folders",
      JSON.stringify(JSON.parse(readFileSync(chatFile, "utf8")).folders) ===
        JSON.stringify([repo]),
      readFileSync(chatFile, "utf8"),
    );
    yield* check("an edit in a repo doesn't ask", !inRepo.asked, "it asked");
    yield* check(
      "the edit in the repo was made",
      existsSync(join(repo, "inside.txt")),
      readdirSync(repo).join(", "),
    );

    const elsewhere = yield* editAsks(
      client,
      model,
      join(outside, "outside.txt"),
      [repo],
    );
    yield* check(
      "an edit outside the chat and its repos asks",
      elsewhere.asked,
      "it didn't ask",
    );
    yield* check(
      "a denied edit outside isn't made",
      !existsSync(join(outside, "outside.txt")),
      "outside.txt exists",
    );

    const noRepos = yield* editAsks(client, model, join(repo, "no-repos.txt"));
    yield* check(
      "without repos, an edit in that folder asks",
      noRepos.asked,
      "it didn't ask",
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
  const only = process.env.E2E_SCENARIOS?.split(",");
  for (const scenario of [
    backgroundWait,
    imageAttachment,
    approval,
    repoFolders,
    question,
    stop,
    rewind,
    subagent,
    subagentStop,
    delegatedSubagent,
    resumeAfterRestart,
    continueAfterRestart,
    sessionLabels,
    importConversation,
    localImage,
    remoteControl,
  ].filter((candidate) => only === undefined || only.includes(candidate.name)))
    yield* scenario(client, model).pipe(
      Effect.catchCause((cause) => check(scenario.name, false, String(cause))),
    );
});

await Effect.runPromise(Effect.scoped(program));
process.exit(process.exitCode ?? 0);
