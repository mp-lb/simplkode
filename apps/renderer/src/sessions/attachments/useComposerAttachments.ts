import type { DraftAttachment } from "@mp-lb/simplkode-app"
import { useCallback, useState } from "react"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import type { ComposerAttachment } from "./ComposerAttachment"
import { createComposerAttachment } from "./createComposerAttachment"
import { uploadAttachment } from "./uploadAttachment"

const releasePreview = (attachment: ComposerAttachment) => {
  if (attachment.previewUrl) URL.revokeObjectURL(attachment.previewUrl)
}

/** An upload restored from a draft: ready, with no local file or thumbnail. */
const restore = (attachment: DraftAttachment): ComposerAttachment => ({
  id: attachment.id,
  file: null,
  name: attachment.name,
  previewUrl: null,
  upload: {
    status: "ready",
    attachmentId: attachment.id,
    kind: attachment.kind,
  },
})

/**
 * The composer's attachments: each uploads as soon as it's added. `initial`
 * restores a draft's.
 */
export function useComposerAttachments(
  initial: ReadonlyArray<DraftAttachment> = []
) {
  const connection = useSessionsConnection()
  // Uploads go over the server's HTTP, which remote control doesn't carry.
  const httpBaseUrl = connection?.httpBaseUrl ?? null

  const [attachments, setAttachments] = useState<ComposerAttachment[]>(() =>
    initial.map(restore)
  )

  const update = useCallback(
    (id: string, upload: ComposerAttachment["upload"]) =>
      setAttachments((current) =>
        current.map((attachment) =>
          attachment.id === id ? { ...attachment, upload } : attachment
        )
      ),
    []
  )

  const add = useCallback(
    (files: ReadonlyArray<File>) => {
      if (!connection || httpBaseUrl === null || files.length === 0) return

      const added = files.map((file) => ({
        file,
        attachment: createComposerAttachment(file),
      }))

      setAttachments((current) => [
        ...current,
        ...added.map(({ attachment }) => attachment),
      ])

      for (const { file, attachment } of added)
        void uploadAttachment(
          { client: connection.client, httpBaseUrl },
          attachment,
          file
        ).then((upload) => update(attachment.id, upload))
    },
    [connection, httpBaseUrl, update]
  )

  // A removed upload is never sent.
  const remove = useCallback((attachment: ComposerAttachment) => {
    setAttachments((current) =>
      current.filter((candidate) => candidate.id !== attachment.id)
    )

    releasePreview(attachment)
  }, [])

  /** Forgets the attachments after a send; the server now owns the uploads. */
  const clear = useCallback(() => {
    setAttachments((current) => {
      current.forEach(releasePreview)

      return []
    })
  }, [])

  /** Replaces the attachments with a draft's, as when it loads late. */
  const reset = useCallback((next: ReadonlyArray<DraftAttachment>) => {
    setAttachments((current) => {
      current.forEach(releasePreview)

      return next.map(restore)
    })
  }, [])

  return {
    attachments,
    add,
    remove,
    clear,
    reset,
    canAttach: httpBaseUrl !== null,
    /** Remote control can't carry uploads, so there's nothing to offer. */
    unavailable: connection !== null && httpBaseUrl === null,
  }
}
