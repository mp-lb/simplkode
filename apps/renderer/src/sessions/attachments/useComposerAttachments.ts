import type { EnvironmentId } from "@mp-lb/simplcode-contracts"
import { useCallback, useState } from "react"
import type { ComposerAttachment } from "./ComposerAttachment"
import { createComposerAttachment } from "./createComposerAttachment"
import { releaseAttachment } from "./releaseAttachment"
import { uploadAttachment } from "./uploadAttachment"

/** The composer's attachments: each uploads as soon as it's added. */
export function useComposerAttachments(environmentId: EnvironmentId | null) {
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
      if (!environmentId || files.length === 0) return

      const added = files.map(createComposerAttachment)

      setAttachments((current) => [...current, ...added])

      for (const attachment of added)
        void uploadAttachment(environmentId, attachment).then((upload) =>
          update(attachment.id, upload)
        )
    },
    [environmentId, update]
  )

  const remove = useCallback(
    (attachment: ComposerAttachment) => {
      setAttachments((current) =>
        current.filter((candidate) => candidate.id !== attachment.id)
      )
      releaseAttachment(environmentId, attachment)
    },
    [environmentId]
  )

  /** Forgets the attachments after a send; the server now owns the uploads. */
  const clear = useCallback(() => {
    setAttachments((current) => {
      for (const attachment of current)
        if (attachment.previewUrl) URL.revokeObjectURL(attachment.previewUrl)

      return []
    })
  }, [])

  return { attachments, add, remove, clear }
}
