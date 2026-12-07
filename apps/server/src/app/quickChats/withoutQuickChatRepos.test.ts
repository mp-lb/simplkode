import type { RepoId } from "@mp-lb/simplcode-app";
import { ProviderId } from "@mp-lb/simplcode-sessions";
import { describe, expect, it } from "vitest";
import { withoutQuickChatRepos } from "./withoutQuickChatRepos.ts";

const providers = [
  { id: ProviderId.make("claude"), kind: "agent" as const },
  { id: ProviderId.make("openai"), kind: "quick_chat" as const },
];

const setup = (provider: string) => ({
  model: { provider: ProviderId.make(provider), model: "m" },
  repoIds: ["6f1c2b3a-0d4e-4f5a-8b6c-7d8e9f0a1b2c" as RepoId],
  worktrees: true,
  tags: ["kept"],
});

describe("withoutQuickChatRepos", () => {
  it("clears a quick chat's repos and worktrees, keeping the rest", () => {
    expect(withoutQuickChatRepos(setup("openai"), providers)).toEqual({
      ...setup("openai"),
      repoIds: [],
      worktrees: false,
    });
  });

  it("leaves an agent's repos alone", () => {
    expect(withoutQuickChatRepos(setup("claude"), providers)).toEqual(
      setup("claude"),
    );
  });
});
