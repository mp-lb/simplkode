import { describe, expect, it } from "vitest"
import { sortRepos } from "./sortRepos"

describe("sortRepos", () => {
  it("sorts by slug, ignoring case", () => {
    const repos = [{ slug: "web" }, { slug: "Core" }, { slug: "api" }]
    expect(sortRepos(repos).map((r) => r.slug)).toEqual(["api", "Core", "web"])
  })
})
