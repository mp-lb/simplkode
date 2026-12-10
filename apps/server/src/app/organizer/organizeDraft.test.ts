import { RepoId, type Repo, type SessionLabels } from "@mp-lb/simplkode-app";
import type { Session } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { organizeDraft } from "./organizeDraft.ts";

const repo = (slug: string): Repo => ({
  id: RepoId.make(crypto.randomUUID()),
  slug,
  localPath: `~/Work/${slug}`,
  remote: `acme/${slug}`,
  type: "github",
  tags: [],
  emoji: "",
  description: "",
  setupCommand: "",
  pinned: false,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
});

const berth = { ...repo("berth"), description: "Agentic work management" };
const forum = repo("forum");

const session = (id: string, title: string, createdAt: string) =>
  ({ id, title, createdAt, parentId: null }) as unknown as Session;

const labels = (id: string, tags: Array<string>, archived = false) =>
  ({
    id,
    tags,
    archived,
    repos: [{ id: berth.id, worktree: null }],
  }) as unknown as SessionLabels;

const setup = (
  answer: unknown,
  sessions = [session("s1", "fix login", "2026-12-02")],
  pinnedTags: ReadonlyArray<string> = [],
) => {
  const prompts: Array<string> = [];
  const deps = {
    sessions: {
      list: Effect.succeed(sessions),
      providers: Effect.succeed([]),
      ask: (prompt: string) => {
        prompts.push(prompt);
        return answer instanceof Error
          ? Effect.fail(answer)
          : Effect.succeed(answer);
      },
    },
    labels: { current: Effect.succeed([labels("s1", ["Bugfix"])]) },
    repos: { get: Effect.succeed([berth, forum]) },
    settings: {
      get: Effect.succeed({ organizerInstructions: "Be playful." } as never),
    },
    pinnedTags: { get: Effect.succeed(pinnedTags) },
  };
  return { deps, prompts };
};

const none = {
  label: null,
  tags: null,
  repoIds: null,
  worktrees: null,
  model: null,
  notes: null,
};

const open = { text: "fix the login page in berth", ...none, previous: none };

describe("organizeDraft", () => {
  it("picks a tidy, distinct label, tags spelled as in use, and repos by slug", async () => {
    const { deps, prompts } = setup({
      label: "fix login.",
      tags: ["bugfix", "ui"],
      repos: ["BERTH", "nope"],
      worktrees: true,
      model: null,
      notes: "",
    });
    const result = await Effect.runPromise(organizeDraft(deps, open));

    expect(result).toEqual({
      label: "fix login 2",
      tags: ["Bugfix", "ui"],
      repoIds: [berth.id],
      worktrees: true,
      model: null,
      notes: "",
    });
    expect(prompts[0]).toContain("Be playful.");
    expect(prompts[0]).toContain("- fix login | tags: Bugfix | repos: berth");
    expect(prompts[0]).toContain("- berth: Agentic work management\n- forum\n");
    expect(prompts[0]).toContain("fix the login page in berth");
  });

  it("counts pinned tags as in use, even on no chat", async () => {
    const { deps, prompts } = setup(
      {
        label: "a",
        tags: ["ux"],
        repos: [],
        worktrees: false,
        model: null,
        notes: "",
      },
      undefined,
      ["UX"],
    );
    const result = await Effect.runPromise(organizeDraft(deps, open));

    expect(prompts[0]).toContain("Tags in use: UX, Bugfix");
    expect(result.tags).toEqual(["UX"]);
  });

  it("leaves what the user set alone, telling the model about it", async () => {
    const { deps, prompts } = setup({
      label: "x",
      tags: ["y"],
      repos: ["forum"],
      worktrees: true,
      model: null,
      notes: "theirs",
    });
    const result = await Effect.runPromise(
      organizeDraft(deps, {
        ...open,
        label: "mine",
        tags: ["a"],
        repoIds: [forum.id],
        worktrees: false,
        notes: "mine too",
      }),
    );

    expect(result).toEqual({
      label: null,
      tags: null,
      repoIds: null,
      worktrees: null,
      model: null,
      notes: null,
    });
    expect(prompts[0]).toContain(
      "Already chosen by the developer:\n- label: mine",
    );
    expect(prompts[0]).toContain("- repos: forum");
    expect(prompts[0]).toContain("- worktrees: false");
    expect(prompts[0]).toContain("- notes: mine too");
  });

  it("shows the model its picks from last time, for the fields it still picks", async () => {
    const { deps, prompts } = setup({
      label: "fix login",
      tags: [],
      repos: [],
      worktrees: false,
      model: null,
      notes: "",
    });
    await Effect.runPromise(
      organizeDraft(deps, {
        ...open,
        tags: ["mine"],
        previous: {
          ...none,
          label: "fix login",
          tags: ["stale"],
          repoIds: [berth.id],
          notes: "The login page rejects valid passwords.",
        },
      }),
    );

    expect(prompts[0]).toContain(
      "Your picks last time:\n- label: fix login\n- repos: berth\n- notes: The login page rejects valid passwords.\n",
    );
    expect(prompts[0]).not.toContain("stale");
  });

  it("gives notes tidied and within the length limit", async () => {
    const { deps } = setup({
      label: "a",
      tags: [],
      repos: [],
      worktrees: false,
      model: null,
      notes: `  ${"x".repeat(600)}  `,
    });
    const result = await Effect.runPromise(organizeDraft(deps, open));
    expect(result.notes).toBe("x".repeat(500));
  });

  it("gives no label while the message doesn't say what it's for", async () => {
    const { deps } = setup({
      label: "",
      tags: [],
      repos: [],
      worktrees: false,
      model: null,
      notes: "",
    });
    expect(
      (await Effect.runPromise(organizeDraft(deps, open))).label,
    ).toBeNull();
  });

  it("leaves archived chats out of the recent ones", async () => {
    const { deps, prompts } = setup(
      {
        label: "a",
        tags: [],
        repos: [],
        worktrees: false,
        model: null,
        notes: "",
      },
      [
        session("s1", "fix login", "2026-12-02"),
        session("s2", "old thing", "2026-12-03"),
      ],
    );
    deps.labels.current = Effect.succeed([
      labels("s1", []),
      labels("s2", [], true),
    ]);
    await Effect.runPromise(organizeDraft(deps, open));
    expect(prompts[0]).not.toContain("old thing");
  });

  it("fails as unavailable when the model can't be asked", async () => {
    const { deps } = setup(new Error("Claude isn't signed in."));
    const error = await Effect.runPromise(
      Effect.flip(organizeDraft(deps, open)),
    );
    expect(error.reason).toBe("unavailable");
  });

  it("fails as too large rather than cutting context", async () => {
    const { deps, prompts } = setup({
      label: "a",
      tags: [],
      repos: [],
      worktrees: false,
      model: null,
      notes: "",
    });
    deps.repos.get = Effect.succeed(
      Array.from({ length: 6000 }, (_, i) =>
        repo(`repo-with-a-long-name-${i}`),
      ),
    );
    const error = await Effect.runPromise(
      Effect.flip(organizeDraft(deps, open)),
    );
    expect(error.reason).toBe("too_large");
    expect(prompts).toHaveLength(0);
  });
});
