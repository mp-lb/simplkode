import type { GitRepoStatus } from "@mp-lb/simplcode-app"
import type { SessionId } from "@mp-lb/simplcode-sessions"
import { describe, expect, it } from "vitest"
import { gitEntries } from "./gitEntries"

const status = (repoId: string, dirty: boolean) =>
  ({
    repoId,
    changes: dirty ? [{ code: " M", path: "a" }] : [],
  }) as unknown as GitRepoStatus

const chat = { _tag: "chat", sessionId: "s1" as SessionId } as const

const kinds = (entries: ReturnType<typeof gitEntries>) =>
  entries.map((e) =>
    e.kind === "repo" ? e.status.repoId : `${e.kind}:${e.enabled}`
  )

describe("gitEntries", () => {
  it("offers commit all for a chat's repos, and sync all only once all are clean", () => {
    expect(
      kinds(gitEntries(chat, [status("a", true), status("b", false)]))
    ).toEqual(["commitAll:true", "syncAll:false", "a", "b"])

    expect(
      kinds(gitEntries(chat, [status("a", false), status("b", false)]))
    ).toEqual(["syncAll:true", "a", "b"])
  })

  it("never offers commit all across all repos", () => {
    expect(
      kinds(
        gitEntries({ _tag: "all" }, [status("a", true), status("b", false)])
      )
    ).toEqual(["syncAll:false", "a", "b"])
  })

  it("has no bulk rows for a single repo", () => {
    expect(kinds(gitEntries(chat, [status("a", true)]))).toEqual(["a"])
  })
})
