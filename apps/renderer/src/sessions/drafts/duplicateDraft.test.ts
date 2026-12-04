import { RepoId } from "@mp-lb/simplcode-app"
import { describe, expect, it } from "vitest"
import { duplicateDraft } from "./duplicateDraft"

const app = RepoId.make("00000000-0000-4000-8000-000000000001")
const api = RepoId.make("00000000-0000-4000-8000-000000000002")

describe("duplicateDraft", () => {
  it("copies the repos and tags, marked as set by the user", () => {
    const draft = duplicateDraft({
      tags: ["bug"],
      repos: [
        { id: app, worktree: null },
        { id: api, worktree: null },
      ],
    })

    expect(draft).toMatchObject({
      repoIds: [app, api],
      tags: ["bug"],
      worktrees: false,
      userSet: ["tags", "repos", "worktrees"],
    })
  })

  it("leaves out the label, prompt, notes and pin", () => {
    expect(duplicateDraft({ tags: [], repos: [] })).toMatchObject({
      sessionId: null,
      title: null,
      text: "",
      notes: "",
      pinned: false,
    })
  })

  it("works in worktrees when any repo did", () => {
    const repos = [
      { id: app, worktree: null },
      { id: api, worktree: "/tmp/api-worktree" },
    ]

    expect(duplicateDraft({ tags: [], repos }).worktrees).toBe(true)
  })

  it("starts empty for a chat without labels", () => {
    expect(duplicateDraft(undefined)).toMatchObject({
      repoIds: [],
      tags: [],
      worktrees: false,
    })
  })
})
