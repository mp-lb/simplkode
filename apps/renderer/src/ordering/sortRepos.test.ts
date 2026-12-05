import { describe, expect, it } from "vitest"
import { sortRepos } from "./sortRepos"

describe("sortRepos", () => {
  it("sorts by slug, ignoring case", () => {
    const repos = [{ slug: "web" }, { slug: "Core" }, { slug: "api" }]
    expect(sortRepos(repos).map((r) => r.slug)).toEqual(["api", "Core", "web"])
  })

  it("puts pinned repos first", () => {
    const repos = [
      { slug: "api", pinned: false },
      { slug: "web", pinned: true },
      { slug: "core", pinned: true },
    ]

    expect(sortRepos(repos).map((r) => r.slug)).toEqual(["core", "web", "api"])
  })
})
