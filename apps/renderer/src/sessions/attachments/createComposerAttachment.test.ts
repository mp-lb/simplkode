import { describe, expect, it, vi } from "vitest"
import { createComposerAttachment } from "./createComposerAttachment"

vi.stubGlobal("URL", {
  ...URL,
  createObjectURL: () => "blob:preview",
  revokeObjectURL: () => {},
})

describe("createComposerAttachment", () => {
  it("sends supported images as images, with a preview", () => {
    const attachment = createComposerAttachment(
      new File(["x"], "a.png", { type: "image/png" })
    )

    expect(attachment).toMatchObject({
      kind: "image",
      mimeType: "image/png",
      previewUrl: "blob:preview",
    })
    expect(attachment.upload).toEqual({ status: "uploading" })
  })

  it("sends other files as files", () => {
    const attachment = createComposerAttachment(
      new File(["x"], "notes.txt", { type: "text/plain" })
    )

    expect(attachment).toMatchObject({
      kind: "file",
      mimeType: "text/plain",
      previewUrl: null,
    })
  })
})
