import { RepoId } from "@mp-lb/simplcode-app"
import { describe, expect, it } from "vitest"
import { applyOrganization } from "./applyOrganization"
import { clearOrganized } from "./clearOrganized"
import type { DraftSetup } from "./DraftSetup"
import { needsConfirming } from "./needsConfirming"
import { setByUser } from "./setByUser"
import { toOrganizerRequest } from "./toOrganizerRequest"

const repo = RepoId.make("00000000-0000-4000-8000-000000000001")

const blank: DraftSetup = {
  label: null,
  tags: [],
  repoIds: [],
  worktrees: false,
  userSet: [],
}

const picks = {
  label: "fix login",
  tags: ["bug"],
  repoIds: [repo],
  worktrees: true,
}

describe("draft setup", () => {
  it("takes the organizer's picks until the user sets a field", () => {
    const mine = setByUser(blank, "tags", { tags: ["mine"] })
    expect(applyOrganization(mine, picks)).toEqual({
      ...mine,
      label: "fix login",
      repoIds: [repo],
      worktrees: true,
    })
  })

  it("keeps the last label when the organizer can't name it", () => {
    const named = applyOrganization(blank, picks)
    expect(applyOrganization(named, { ...picks, label: null }).label).toBe(
      "fix login"
    )
  })

  it("asks with what the user set, and nothing without a message", () => {
    const mine = setByUser(blank, "label", { label: "mine" })
    expect(toOrganizerRequest(mine, " fix it ")).toEqual({
      text: "fix it",
      label: "mine",
      tags: null,
      repoIds: null,
      worktrees: null,
    })

    expect(toOrganizerRequest(mine, "  ")).toBeNull()
  })

  it("drops only the organizer's picks when cleared", () => {
    const mixed = setByUser(applyOrganization(blank, picks), "tags", {
      tags: ["mine"],
    })

    expect(clearOrganized(mixed)).toEqual({
      ...mixed,
      label: null,
      repoIds: [],
      worktrees: false,
    })
  })

  it("asks to confirm until the user owns everything and there's a label", () => {
    expect(needsConfirming(applyOrganization(blank, picks))).toBe(true)

    const owned = (["tags", "repos", "worktrees"] as const).reduce(
      (setup, field) => setByUser(setup, field, {}),
      setByUser(blank, "label", { label: "x" })
    )

    expect(needsConfirming(owned)).toBe(false)
    expect(needsConfirming(setByUser(owned, "label", { label: " " }))).toBe(
      true
    )
  })
})
