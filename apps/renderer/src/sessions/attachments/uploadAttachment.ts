import type { SessionsConnection } from "../../server/SessionsConnection"
import { callSessions } from "../../server/callSessions"
import type { ComposerAttachment } from "./ComposerAttachment"
import { uploadBytes } from "./uploadBytes"

/** Uploads an attachment to the local server; resolves to its new state. */
export async function uploadAttachment(
  connection: SessionsConnection,
  attachment: ComposerAttachment,
  file: File
): Promise<ComposerAttachment["upload"]> {
  const prepared = await callSessions(
    connection.client.prepareUpload({
      name: attachment.name,
      mimeType: file.type,
      sizeBytes: file.size,
    })
  )

  if (!prepared.ok) return { status: "failed", reason: prepared.message }

  try {
    await uploadBytes({
      url: new URL(prepared.value.uploadUrl, connection.httpBaseUrl).toString(),
      file,
    })
  } catch (error) {
    console.error("Attachment upload failed", error)

    return { status: "failed", reason: "Upload failed" }
  }

  return {
    status: "ready",
    attachmentId: prepared.value.attachmentId,
    kind: prepared.value.kind,
  }
}
