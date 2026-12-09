import { describe, expect, it } from "vitest"
import { sectionActions } from "./sectionActions"

describe("sectionActions", () => {
  it("lets pinned chats be unpinned or archived", () => {
    expect(sectionActions("pinned")).toEqual(["unpin_all", "archive_all"])
  })

  it("lets working chats be stopped or archived", () => {
    expect(sectionActions("working")).toEqual(["stop_all", "archive_all"])
  })

  it("lets archived chats be deleted", () => {
    expect(sectionActions("archived")).toEqual(["delete_archived"])
  })

  it("offers nothing for drafts or cleanups", () => {
    expect(sectionActions("drafts")).toEqual([])
    expect(sectionActions("cleanup")).toEqual([])
  })
})
