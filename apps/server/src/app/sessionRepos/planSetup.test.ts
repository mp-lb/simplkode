import { RepoId, type Repo, type RepoType } from "@mp-lb/simplcode-app";
import { describe, expect, it } from "vitest";
import { planSetup } from "./planSetup.ts";

const repo = (slug: string, type: RepoType): Repo => ({
  id: RepoId.make(crypto.randomUUID()),
  slug,
  localPath: `/home/me/${slug}`,
  remote: type === "github" ? `acme/${slug}` : null,
  type,
  tags: [],
  emoji: "",
  description: "",
  setupCommand: "pnpm install",
  pinned: false,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
});

describe("planSetup", () => {
  it("uses a plain folder in place, even when asked for worktrees", () => {
    const app = repo("app", "github");
    const notes = repo("notes", "folder");

    const plan = planSetup({
      repos: [app, notes],
      repoIds: [app.id, notes.id],
      worktrees: true,
    });

    expect(plan?.map((step) => [step.worktree?.id, step.setup?.id])).toEqual([
      [`worktree:${app.id}`, `setup:${app.id}`],
      [undefined, undefined],
    ]);
  });
});
