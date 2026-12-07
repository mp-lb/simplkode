import { AttachmentId } from "@mp-lb/simplkode-sessions"
import { describe, expect, it } from "vitest"
import type { ComposerAttachment } from "./ComposerAttachment"
import { readyAttachmentIds } from "./readyAttachmentIds"

const attachment = (
  upload: ComposerAttachment["upload"]
): ComposerAttachment => ({
  id: "local",
  file: new File(["hi"], "notes.txt", { type: "text/plain" }),
  name: "notes.txt",
  previewUrl: null,
  upload,
})

describe("readyAttachmentIds", () => {
  it("uses the uploaded attachment ids", () => {
    const id = AttachmentId.make("abc")

    expect(
      readyAttachmentIds([
        attachment({ status: "ready", attachmentId: id, kind: "file" }),
      ])
    ).toEqual([id])
  })

  it("is null while an upload is unfinished or failed", () => {
    expect(readyAttachmentIds([attachment({ status: "uploading" })])).toBeNull()
    expect(
      readyAttachmentIds([attachment({ status: "failed", reason: "x" })])
    ).toBeNull()
  })
})
