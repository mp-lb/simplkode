import type { RepoId, ResolvedRepo } from "@mp-lb/simplcode-app"
import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { RepoForm } from "./RepoForm"

const create = vi.fn(async () => ({ ok: true }))
const update = vi.fn(async () => ({ ok: true }))

vi.mock("./useRepoActions", () => ({
  useRepoActions: () => ({ create, update }),
}))

vi.mock("../appSettings/useAppSettings", () => ({
  useAppSettings: () => null,
}))

const config = {
  _tag: "loaded",
  config: {
    emoji: "🔧",
    description: "Fit-out planner",
    tags: ["web"],
    setupCommand: "pnpm install",
  },
} as const

const content = {
  slug: "fitout",
  localPath: "~/Work/fitout",
  remote: "acme/fitout",
  type: "github",
} as const

/** fitout as the repo list gives it: the file's values in effect, `overrides` its own. */
const resolved = (more: Partial<ResolvedRepo> = {}): ResolvedRepo => ({
  ...content,
  id: "r1" as RepoId,
  emoji: "🔧",
  description: "Fit-out planner",
  tags: ["web"],
  setupCommand: "pnpm install",
  pinned: false,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  overrides: [],
  config,
  ...more,
})

const save = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }))

beforeEach(() => {
  create.mockClear()
  update.mockClear()
})

const field = (label: RegExp) => screen.getByLabelText(label)

describe("RepoForm", () => {
  it("adds a repo with the file's values read-only, storing only overrides", async () => {
    render(
      <RepoForm
        repo={null}
        added={{
          values: {
            ...content,
            emoji: "",
            description: "",
            tags: [],
            setupCommand: "",
          },
          config,
          problem: null,
        }}
        repos={[]}
        onDone={vi.fn()}
      />
    )

    // The file's values show, disabled, until overridden.
    expect(field(/^Description/)).toBeDisabled()
    expect(field(/^Description/)).toHaveValue("Fit-out planner")
    expect(screen.getByText("web")).toBeInTheDocument()
    expect(screen.getAllByText("from config.yaml")).toHaveLength(4)

    fireEvent.click(
      screen.getByRole("button", {
        name: "Override the config file's worktree setup command",
      })
    )

    expect(field(/^Worktree setup command/)).toBeEnabled()
    expect(field(/^Worktree setup command/)).toHaveValue("pnpm install")
    fireEvent.change(field(/^Worktree setup command/), {
      target: { value: "zap task setup" },
    })

    // Overriding without changing anything stores nothing.
    fireEvent.click(
      screen.getByRole("button", {
        name: "Override the config file's description",
      })
    )

    save("Add repo")

    await vi.waitFor(() => expect(create).toHaveBeenCalledOnce())
    expect(create).toHaveBeenCalledWith({
      ...content,
      emoji: "",
      description: "",
      tags: [],
      setupCommand: "zap task setup",
    })
  })

  it("keeps inherited values out of the app when saving an edit", async () => {
    render(
      <RepoForm repo={resolved()} added={null} repos={[]} onDone={vi.fn()} />
    )

    expect(field(/^Description/)).toBeDisabled()
    expect(screen.queryByText("overrides config.yaml")).not.toBeInTheDocument()
    save("Save")

    await vi.waitFor(() => expect(update).toHaveBeenCalledOnce())
    expect(update).toHaveBeenCalledWith("r1", {
      ...content,
      emoji: "",
      description: "",
      tags: [],
      setupCommand: "",
    })
  })

  it("resets an override to the file's value", async () => {
    render(
      <RepoForm
        repo={resolved({ description: "Mine", overrides: ["description"] })}
        added={null}
        repos={[]}
        onDone={vi.fn()}
      />
    )

    expect(field(/^Description/)).toBeEnabled()
    expect(field(/^Description/)).toHaveValue("Mine")
    expect(screen.getByText("overrides config.yaml")).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole("button", {
        name: "Reset description to the config file's",
      })
    )

    expect(field(/^Description/)).toBeDisabled()
    expect(field(/^Description/)).toHaveValue("Fit-out planner")
    save("Save")

    await vi.waitFor(() => expect(update).toHaveBeenCalledOnce())
    expect(update).toHaveBeenCalledWith(
      "r1",
      expect.objectContaining({ description: "" })
    )
  })
})
