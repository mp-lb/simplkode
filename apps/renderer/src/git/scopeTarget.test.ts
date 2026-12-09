import type { RepoId } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { describe, expect, it } from "vitest"
import { scopeTarget } from "./scopeTarget"

const ids = ["r1" as RepoId]

describe("scopeTarget", () => {
  it("targets a chat's repos in its session", () => {
    expect(
      scopeTarget({ _tag: "chat", sessionId: "s1" as SessionId }, ids)
    ).toEqual({ _tag: "session", sessionId: "s1", repoIds: ids })
  })

  it("targets one repo's own checkout", () => {
    expect(scopeTarget({ _tag: "repo", repoId: "r1" as RepoId }, ids)).toEqual({
      _tag: "all",
      repoIds: ids,
    })
  })
})
