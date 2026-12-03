import type { SessionLabels } from "@mp-lb/simplcode-app";
import {
  SessionId,
  type Entry,
  type Session,
  type Transcript,
} from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import type { OrganizerProgress } from "./makeOrganizerStore.ts";
import { organizeSession } from "./organizeSession.ts";

const id = SessionId.make("s1");
const session = (title: string, otherId = id): Session =>
  ({
    id: otherId,
    title,
    status: "idle",
    model: { provider: "claude", model: "claude-opus-5-5" },
    access: "full",
    parentId: null,
    takesMessages: true,
    lastReplyAt: null,
    createdAt: "2026-12-02T00:00:00.000Z",
    updatedAt: "2026-12-02T00:00:00.000Z",
  }) as Session;
const prompt = (text: string): Entry => ({
  type: "user",
  id: text,
  at: "2026-12-02T00:00:00.000Z",
  text,
  attachments: [],
});

/** Runs one look with fakes: the model gives `answer`; returns what changed. */
function look(input: {
  readonly answer: unknown;
  readonly prompts: ReadonlyArray<string>;
  readonly title?: string;
  readonly progress?: OrganizerProgress;
  readonly others?: ReadonlyArray<Session>;
  readonly pinnedTags?: ReadonlyArray<string>;
}) {
  const title = input.title ?? "fix it";
  let progress = input.progress;
  const renames: Array<string> = [];
  const added: Array<ReadonlyArray<string>> = [];
  const prompts: Array<string> = [];
  const transcript = {
    session: session(title),
    entries: input.prompts.map(prompt),
    requests: [],
    queue: [],
  } as unknown as Transcript;
  const labels: ReadonlyArray<SessionLabels> = [];
  const run = organizeSession(
    {
      sessions: {
        list: undefined as never,
        transcript: () => Effect.succeed(transcript),
        rename: (_, next) => Effect.sync(() => void renames.push(next)),
        ask: (text) =>
          Effect.sync(() => {
            prompts.push(text);
            return input.answer;
          }),
      },
      store: {
        track: (_, first) =>
          Effect.sync(() => {
            progress ??= { done: false, firstTitle: first, promptsSeen: 0 };
            return progress;
          }),
        record: (_, next) => Effect.sync(() => (progress = next)),
      },
      labels: {
        current: Effect.succeed(labels),
        addTags: (_, tags) => Effect.sync(() => void added.push(tags)),
      },
      settings: {
        get: Effect.succeed({
          reposFolder: "~/Work",
          worktreesFolder: "/w",
          organizerInstructions: "Short labels.",
        }),
      },
      pinnedTags: { get: Effect.succeed(input.pinnedTags ?? []) },
    },
    id,
    [session(title), ...(input.others ?? [])],
  );
  Effect.runSync(run);
  return { renames, added, prompts, progress };
}

describe("organizeSession", () => {
  it("names and tags a session once it can tell what it's for", () => {
    const result = look({
      answer: { ready: true, label: "Login Bug.", tags: ["bug"] },
      prompts: ["fix the login page"],
    });
    expect(result.renames).toEqual(["Login Bug"]);
    expect(result.added).toEqual([["bug"]]);
    expect(result.progress).toMatchObject({ done: true, promptsSeen: 1 });
    expect(result.prompts[0]).toContain("Short labels.");
  });

  it("passes until the next prompt while it can't tell", () => {
    const result = look({
      answer: { ready: false, label: "", tags: [] },
      prompts: ["hi"],
    });
    expect(result.renames).toEqual([]);
    expect(result.progress).toMatchObject({ done: false, promptsSeen: 1 });
  });

  it("waits for a prompt it hasn't read", () => {
    const result = look({
      answer: { ready: true, label: "x", tags: [] },
      prompts: ["hi"],
      progress: { done: false, firstTitle: "fix it", promptsSeen: 1 },
    });
    expect(result.prompts).toEqual([]);
  });

  it("decides by the third prompt", () => {
    const result = look({
      answer: { ready: false, label: "vague thing", tags: [] },
      prompts: ["hi", "hello", "ok"],
      progress: { done: false, firstTitle: "fix it", promptsSeen: 2 },
    });
    expect(result.prompts[0]).toContain("Decide now");
    expect(result.renames).toEqual(["vague thing"]);
    expect(result.progress?.done).toBe(true);
  });

  it("keeps a title the user gave, and still adds tags", () => {
    const result = look({
      answer: { ready: true, label: "login bug", tags: ["bug"] },
      prompts: ["fix the login page"],
      title: "my name",
      progress: { done: false, firstTitle: "fix it", promptsSeen: 0 },
    });
    expect(result.renames).toEqual([]);
    expect(result.added).toEqual([["bug"]]);
  });

  it("numbers a label another session has", () => {
    const result = look({
      answer: { ready: true, label: "cli chaos", tags: [] },
      prompts: ["the cli is broken again"],
      others: [session("cli chaos", SessionId.make("s2"))],
    });
    expect(result.renames).toEqual(["cli chaos 2"]);
  });

  it("offers pinned tags as in use, even on no session", () => {
    const result = look({
      answer: { ready: true, label: "login bug", tags: ["bug"] },
      prompts: ["fix the login page"],
      pinnedTags: ["Bug"],
    });
    expect(result.prompts[0]).toContain("Tags in use: Bug");
    expect(result.added).toEqual([["Bug"]]);
  });

  it("waits for the next prompt when the answer is unreadable", () => {
    const result = look({ answer: { nope: true }, prompts: ["fix the login"] });
    expect(result.renames).toEqual([]);
    expect(result.progress).toMatchObject({ done: false, promptsSeen: 1 });
  });
});
