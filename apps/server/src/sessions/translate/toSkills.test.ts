import { describe, expect, it } from "vitest";
import { toSkills } from "./toSkills.ts";
import { toSlashCommands } from "./toSlashCommands.ts";

describe("toSkills", () => {
  it("keeps enabled user-invocable skills, maps scopes, and deduplicates by name", () => {
    const result = toSkills([
      {
        name: "review",
        path: "/home/me/.claude/skills/review/SKILL.md",
        enabled: true,
        scope: "user",
        description: "Review changes",
        shortDescription: "Quick review",
      },
      {
        name: "REVIEW",
        path: "/repo/.claude/skills/review/SKILL.md",
        enabled: true,
        scope: "project",
        description: "Duplicate ignored",
      },
      {
        name: "disabled-skill",
        path: "/repo/.claude/skills/disabled/SKILL.md",
        enabled: false,
        scope: "project",
      },
      {
        name: "agent-only",
        path: "/repo/.claude/skills/agent-only/SKILL.md",
        enabled: true,
        userInvocable: false,
        scope: "project",
      },
      {
        name: "deploy",
        displayName: "ops:deploy",
        path: "/repo/.claude/skills/deploy/SKILL.md",
        enabled: true,
        scope: "repo",
        description: "Deploy release",
      },
    ]);

    expect(result).toEqual([
      {
        name: "review",
        displayName: null,
        description: "Quick review",
        scope: "user",
      },
      {
        name: "deploy",
        displayName: "ops:deploy",
        description: "Deploy release",
        scope: "project",
      },
    ]);
  });
});

describe("toSlashCommands", () => {
  it("drops /plan, strips leading slashes, and deduplicates", () => {
    const result = toSlashCommands([
      { name: "compact", description: "Compact context" },
      { name: "/COMPACT", description: "Duplicate" },
      { name: "plan", description: "Enter plan mode" },
      { name: "/Plan", description: "Also refused" },
      { name: "goal", input: { hint: "Describe goal" } },
    ]);

    expect(result).toEqual([
      { name: "compact", description: "Compact context", hint: null },
      { name: "goal", description: null, hint: "Describe goal" },
    ]);
  });
});
