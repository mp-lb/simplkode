import { describe, expect, it } from "vitest"
import type { ComposerAttachment } from "./ComposerAttachment"
import { toChatAttachments } from "./toChatAttachments"

const attachment = (
  upload: ComposerAttachment["upload"]
): ComposerAttachment => ({
  id: "local",
  file: new File(["hi"], "notes.txt", { type: "text/plain" }),
  kind: "file",
  name: "notes.txt",
  mimeType: "text/plain",
  sizeBytes: 2,
  previewUrl: null,
  upload,
})

describe("toChatAttachments", () => {
  it("uses the uploaded attachment ids", () => {
    expect(
      toChatAttachments([attachment({ status: "ready", attachmentId: "abc" })])
    ).toEqual([
      {
        type: "file",
        id: "abc",
        name: "notes.txt",
        mimeType: "text/plain",
        sizeBytes: 2,
      },
    ])
  })

  it("is null while an upload is unfinished or failed", () => {
    expect(toChatAttachments([attachment({ status: "uploading" })])).toBeNull()
    expect(
      toChatAttachments([attachment({ status: "failed", reason: "x" })])
    ).toBeNull()
  })
})
