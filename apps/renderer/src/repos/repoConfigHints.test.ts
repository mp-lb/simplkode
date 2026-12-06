import { describe, expect, it } from "vitest"
import { repoConfigHints } from "./repoConfigHints"

describe("repoConfigHints", () => {
  it("falls back to default hints when no repo config is loaded", () => {
    const hints = repoConfigHints(null, {
      description: "",
      setupCommand: "",
      tags: [],
    })
    expect(hints.setupPlaceholder).toBe("pnpm install")
    expect(hints.setupHint).toMatch(/Runs in each new worktree/)
    expect(hints.tagsHint).toBeNull()
  })

  it("shows when fields inherit from .simplcode/config.yaml", () => {
    const hints = repoConfigHints(
      { setupCommand: "zap task worktree-setup", tags: ["core", "web"] },
      { description: "", setupCommand: "", tags: [] }
    )

    expect(hints.setupPlaceholder).toBe("zap task worktree-setup")
    expect(hints.setupHint).toContain("Using repo settings")
    expect(hints.setupHint).toContain("zap task worktree-setup")
    expect(hints.tagsHint).toContain("Using repo settings")
    expect(hints.tagsHint).toContain("core, web")
  })

  it("shows when app values override .simplcode/config.yaml", () => {
    const hints = repoConfigHints(
      { setupCommand: "zap task worktree-setup", tags: ["core"] },
      { description: "", setupCommand: "pnpm install", tags: ["custom"] }
    )

    expect(hints.setupHint).toContain("Overrides .simplcode/config.yaml")
    expect(hints.tagsHint).toContain("Overrides .simplcode/config.yaml")
  })
})
