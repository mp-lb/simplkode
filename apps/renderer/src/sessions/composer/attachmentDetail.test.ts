import { describe, expect, it } from "vitest"
import type { AttachmentId } from "@mp-lb/simplkode-sessions"
import type { ComposerAttachment } from "../attachments/ComposerAttachment"
import { attachmentDetail } from "./attachmentDetail"

const attachment = (
  overrides: Partial<ComposerAttachment>
): ComposerAttachment => ({
  id: "a",
  file: null,
  name: "notes.md",
  previewUrl: null,
  upload: { status: "uploading" },
  ...overrides,
})

const ready = (kind: "image" | "file") =>
  ({ status: "ready", attachmentId: "x" as AttachmentId, kind }) as const

describe("attachmentDetail", () => {
  it("says it's uploading", () => {
    expect(attachmentDetail(attachment({}))).toBe("Uploading…")
  })

  it("gives the reason an upload failed", () => {
    expect(
      attachmentDetail(
        attachment({ upload: { status: "failed", reason: "Too large" } })
      )
    ).toBe("Too large")
  })

  it("gives the size of a local file", () => {
    const file = new File(["x".repeat(2048)], "notes.md")
    expect(attachmentDetail(attachment({ file, upload: ready("file") }))).toBe(
      "2.00 KB"
    )
  })

  it("gives a restored upload's type", () => {
    expect(attachmentDetail(attachment({ upload: ready("file") }))).toBe("MD")
    expect(
      attachmentDetail(
        attachment({ name: "screenshot", upload: ready("image") })
      )
    ).toBe("Image")
  })
})
