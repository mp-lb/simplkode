import { describe, expect, it } from "vitest"
import { readRepoExport } from "./readRepoExport"

describe("readRepoExport", () => {
  it("reads an export", () => {
    const result = readRepoExport(
      JSON.stringify({
        version: 1,
        repos: [
          {
            slug: "forum",
            localPath: "~/Work/forum",
            remote: "mp-lb/forum",
            tags: [],
          },
        ],
      })
    )

    expect(result.ok && result.value.repos[0]?.slug).toBe("forum")
  })

  it("says why a file isn't an export", () => {
    const result = readRepoExport('{"version":2,"repos":[]}')
    expect(result.ok).toBe(false)
    expect(!result.ok && result.message).toMatch(
      /^That file isn't a Simplcode export/
    )
  })
})
