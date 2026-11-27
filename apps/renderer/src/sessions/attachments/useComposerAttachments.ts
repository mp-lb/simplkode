import { useCallback, useState } from "react"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import type { ComposerAttachment } from "./ComposerAttachment"
import { createComposerAttachment } from "./createComposerAttachment"
import { uploadAttachment } from "./uploadAttachment"

const releasePreview = (attachment: ComposerAttachment) => {
  if (attachment.previewUrl) URL.revokeObjectURL(attachment.previewUrl)
}

/** The composer's attachments: each uploads as soon as it's added. */
export function useComposerAttachments() {
  const connection = useSessionsConnection()
  const [attachments, setAttachments] = useState<ComposerAttachment[]>([])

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
      if (!connection || files.length === 0) return

      const added = files.map(createComposerAttachment)

      setAttachments((current) => [...current, ...added])

      for (const attachment of added)
        void uploadAttachment(connection, attachment).then((upload) =>
          update(attachment.id, upload)
        )
    },
    [connection, update]
  )

  // A removed upload is never sent; the server discards unsent uploads.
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

  return { attachments, add, remove, clear, canAttach: connection !== null }
}
