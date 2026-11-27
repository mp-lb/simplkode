import { describe, expect, it, vi } from "vitest"
import { createComposerAttachment } from "./createComposerAttachment"

vi.stubGlobal("URL", {
  ...URL,
  createObjectURL: () => "blob:preview",
  revokeObjectURL: () => {},
})

describe("createComposerAttachment", () => {
  it("shows images with a preview", () => {
    const attachment = createComposerAttachment(
      new File(["x"], "a.png", { type: "image/png" })
    )

    expect(attachment).toMatchObject({
      name: "a.png",
      previewUrl: "blob:preview",
    })

    expect(attachment.upload).toEqual({ status: "uploading" })
  })

  it("shows other files by name", () => {
    const attachment = createComposerAttachment(
      new File(["x"], "notes.txt", { type: "text/plain" })
    )

    expect(attachment).toMatchObject({ name: "notes.txt", previewUrl: null })
  })
})
