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

describe("RepoForm", () => {
  it("adds a repo without storing the values its file gives", async () => {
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

    // The file's values show as inherited.
    expect(screen.getByPlaceholderText("Fit-out planner")).toHaveValue("")
    expect(screen.getByText("web")).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("Worktree setup command"), {
      target: { value: "zap task setup" },
    })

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

    expect(screen.getByLabelText("Description")).toHaveValue("")
    expect(screen.queryByText(/^Overrides/)).not.toBeInTheDocument()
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

  it("clears an override back to the file's value", async () => {
    render(
      <RepoForm
        repo={resolved({ description: "Mine", overrides: ["description"] })}
        added={null}
        repos={[]}
        onDone={vi.fn()}
      />
    )

    expect(screen.getByLabelText("Description")).toHaveValue("Mine")
    // Each field says where its value comes from; only an override resets.
    expect(screen.getAllByText(/^From/)).toHaveLength(3)
    expect(screen.getByText(/^Overrides/)).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Use the repo file's emoji" })
    ).not.toBeInTheDocument()

    fireEvent.click(
      screen.getByRole("button", { name: "Use the repo file's description" })
    )

    expect(screen.getByLabelText("Description")).toHaveValue("")
    save("Save")

    await vi.waitFor(() => expect(update).toHaveBeenCalledOnce())
    expect(update).toHaveBeenCalledWith(
      "r1",
      expect.objectContaining({ description: "" })
    )
  })
})
