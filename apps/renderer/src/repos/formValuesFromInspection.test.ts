import { describe, expect, it } from "vitest"
import { formValuesFromInspection } from "./formValuesFromInspection"

describe("formValuesFromInspection", () => {
  it("uses the repo the folder would be added as", () => {
    expect(
      formValuesFromInspection("~/Work/app", {
        repo: {
          slug: "my-app",
          localPath: "~/Work/app",
          remote: null,
          type: "folder",
          tags: [],
          emoji: "",
          description: "",
          setupCommand: "",
        },
        problem: null,
        config: { _tag: "missing" },
      })
    ).toEqual({
      slug: "my-app",
      localPath: "~/Work/app",
      remote: "",
      type: "folder",
      tags: [],
      emoji: "",
      description: "",
      setupCommand: "",
    })
  })

  it("slugs an unrecognized folder after its name", () => {
    const values = formValuesFromInspection("~/Work/notes/", {
      repo: null,
      problem: "It isn't a Git repo.",
      config: { _tag: "missing" },
    })

    expect(values.slug).toBe("notes")
    expect(values.localPath).toBe("~/Work/notes/")
  })

  it("leaves the slug empty when the name can't be one", () => {
    const values = formValuesFromInspection("~/Work/my notes", {
      repo: null,
      problem: null,
      config: { _tag: "missing" },
    })

    expect(values.slug).toBe("")
  })
})
